import type { LeadDetail } from "@/lib/api/types";
import { PROPERTY_TYPE_LABEL } from "@/lib/lead-display";
import districts from "@/lib/591-districts.json";

type District = { city: string; regionId: number; district: string; sectionId: number };
const DISTRICTS: District[] = districts;
const CITIES = [...new Set(DISTRICTS.map((item) => item.city))];
const CITY_IDS = new Map(CITIES.map((city) => [city, DISTRICTS.find((item) => item.city === city)!.regionId]));

function normalize(value: string): string {
  return value.replace(/臺/g, "台").replace(/\s/g, "").trim();
}

function cityHints(value: string): string[] {
  const text = normalize(value);
  return CITIES.filter((city) => text.includes(city) || text.includes(city.slice(0, -1)));
}

function districtMatches(location: string): District[] {
  const target = normalize(location);
  return DISTRICTS.filter(({ city, district }) => {
    const short = district.replace(/[區市鄉鎮]$/, "");
    const cityShort = city.slice(0, -1);
    return [district, short, city + district, city + short, cityShort + district, cityShort + short]
      .some((name) => normalize(name) === target);
  });
}

export type PropertySearch = {
  url: string;
  applied: string[];
  manual: string[];
  cityChoices: string[];
  resolvedCity: string;
};

/** 行政區代碼來自 591 公開網站地圖，無法判斷縣市時讓使用者選擇。 */
export function build591Search(lead: LeadDetail, selectedCity = ""): PropertySearch {
  const params = ["firstRow=0", "shType=list", "type=2"];
  const applied: string[] = [];
  const manual: string[] = [];
  const location = lead.location?.trim() ?? "";
  const candidates = location ? districtMatches(location) : [];
  const locationHints = cityHints(location);
  const rawHints = cityHints(lead.raw_requirement ?? "");
  const hintedCity = locationHints.length === 1 ? locationHints[0] : rawHints.length === 1 ? rawHints[0] : "";
  const choiceCities = candidates.length > 1 ? [...new Set(candidates.map((item) => item.city))] : CITIES;
  const validCities = candidates.length ? [...new Set(candidates.map((item) => item.city))] : CITIES;
  const city = validCities.includes(selectedCity) ? selectedCity
    : candidates.length === 1 ? candidates[0].city
    : validCities.includes(hintedCity) ? hintedCity : "";
  const cityChoices = candidates.length === 1 ? [] : choiceCities;
  const district = candidates.find((item) => item.city === city);

  if (city) {
    params.unshift(`regionid=${CITY_IDS.get(city)}`);
    if (district) {
      const selected = [district];
      const raw = normalize(lead.raw_requirement ?? "");
      const short = district.district.replace(/[區市鄉鎮]$/, "");
      for (const other of DISTRICTS.filter((item) => item.city === city && item.sectionId !== district.sectionId)) {
        const otherShort = other.district.replace(/[區市鄉鎮]$/, "");
        if (short.length > 1 && otherShort.length > 1 &&
            (raw.includes(`${short}或${otherShort}`) || raw.includes(`${otherShort}或${short}`) ||
             raw.includes(`${district.district}或${other.district}`) || raw.includes(`${other.district}或${district.district}`))) selected.push(other);
      }
      params.splice(1, 0, `section=${selected.map((item) => item.sectionId).join(",")}`);
      applied.push(selected.map((item) => `${item.city}${item.district}`).join("、"));
    } else if (location) {
      const keyword = normalize(location).replace(new RegExp(`^${city.slice(0, -1)}[市縣]?`), "");
      if (keyword) {
        params.push(`keywords=${encodeURIComponent(keyword)}`);
        applied.push(`地名關鍵字：${keyword}`);
        manual.push("關鍵字搜尋可能包含鄰近地區，請核對房源地址");
      } else {
        applied.push(city);
      }
    } else {
      applied.push(city);
    }
  } else {
    manual.push(location ? `請先選擇「${location}」所在縣市` : "請先選擇搜尋縣市");
  }

  const min = lead.budget_min == null ? null : Math.ceil(lead.budget_min / 10000);
  const max = lead.budget_max == null ? null : Math.floor(lead.budget_max / 10000);
  if (max !== null && (min === null || min <= max)) {
    params.push(`price=$${min ?? ""}_$${max ?? ""}`);
    applied.push(`售價：${min ?? "不限"}–${max ?? "不限"} 萬`);
    if (lead.budget_is_approximate) manual.push("預算為約略值，請確認搜尋範圍");
  } else if (min !== null || max !== null) {
    manual.push("售價範圍需於平台手動設定");
  }

  if ([1, 2, 3, 4].includes(lead.rooms ?? 0)) {
    params.push(`pattern=${lead.rooms}`);
    applied.push(`${lead.rooms} 房`);
  } else if (lead.rooms != null) {
    manual.push(`格局：${lead.rooms} 房`);
  }

  if (lead.parking === true) {
    params.push("label=7");
    applied.push("含車位");
    manual.push("車位型式（如平面車位）需查看房源詳情");
    if (lead.raw_requirement && /兩台車|兩個車位|雙車位|雙平車/.test(lead.raw_requirement)) {
      manual.push("需要兩個車位：591 僅帶入含車位，請逐筆確認車位數量");
    }
  } else if (lead.parking === false) {
    manual.push("不需要車位：平台未帶入排除條件");
  }

  if (lead.building_age_max != null && lead.building_age_max > 0) {
    params.push(`houseage=$_$${lead.building_age_max}`);
    applied.push(`屋齡 ${lead.building_age_max} 年內`);
  }
  if (lead.property_type === "APARTMENT") {
    params.push("shape=1");
    applied.push("公寓");
  } else if (lead.property_type != null) {
    manual.push(`房屋類型：${PROPERTY_TYPE_LABEL[lead.property_type]}`);
  }
  if (lead.raw_requirement?.includes("不要太高樓層")) manual.push("樓層不要太高：請於平台確認樓層");
  if (lead.raw_requirement?.includes("機捷")) manual.push("機捷附近：請於平台確認距離");

  if (!city) {
    return {
      url: "https://sale.591.com.tw/",
      applied: [],
      manual: [...manual, ...applied.map((value) => `${value}（請手動設定）`)],
      cityChoices,
      resolvedCity: "",
    };
  }
  return { url: `https://sale.591.com.tw/?${params.join("&")}`, applied, manual, cityChoices, resolvedCity: city };
}
