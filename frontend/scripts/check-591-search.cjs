/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");

const districts = require("../src/lib/591-districts.json");
const source = fs.readFileSync(path.join(__dirname, "../src/lib/property-search.ts"), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
}).outputText;
const testedExports = {};
vm.runInNewContext(compiled, {
  exports: testedExports,
  require: (name) => name.endsWith("591-districts.json")
    ? districts
    : { PROPERTY_TYPE_LABEL: { APARTMENT: "公寓" } },
});

function lead(fields) {
  return {
    location: null, raw_requirement: null, budget_min: null, budget_max: null,
    budget_is_approximate: false, rooms: null, parking: null,
    building_age_max: null, property_type: null, ...fields,
  };
}

test("網站地圖的 370 個行政區都有可帶入的縣市與行政區代碼", () => {
  assert.equal(districts.length, 370);
  for (const item of districts) {
    const result = testedExports.build591Search(lead({ location: item.city + item.district }));
    assert.ok(result.url.includes(`regionid=${item.regionId}&section=${item.sectionId}`), item.city + item.district);
  }
});

test("沒有縣市但行政區名稱唯一時也能自動帶入", () => {
  const samples = [
    ["南屯", "regionid=8&section=105"],
    ["大里", "regionid=8&section=107"],
    ["板橋", "regionid=3&section=26"],
  ];
  for (const [location, query] of samples) {
    assert.ok(testedExports.build591Search(lead({ location })).url.includes(query), location);
  }
  assert.ok(testedExports.build591Search(lead({ location: "台北大安區" })).url.includes("regionid=1&section=5"));
});

test("同名行政區先選縣市，再保留預算等條件", () => {
  const unresolved = testedExports.build591Search(lead({ location: "南區", budget_max: 10000000 }));
  assert.equal(unresolved.resolvedCity, "");
  assert.deepEqual(Array.from(unresolved.cityChoices), ["台中市", "台南市"]);
  assert.equal(testedExports.build591Search(lead({ location: "南區", raw_requirement: "目前住台北市，想買南區" })).resolvedCity, "");
  const resolved = testedExports.build591Search(lead({ location: "南區", budget_max: 10000000 }), "台中市");
  assert.ok(resolved.url.includes("regionid=8&section=100"));
  assert.ok(resolved.url.includes("price=$_$1000"));
});

test("蔡明宏的雙區域、預算與公寓可以同時帶入", () => {
  const result = testedExports.build591Search(lead({
    location: "三重", raw_requirement: "三重或蘆洲都可以，不要太高樓層",
    budget_min: 12000000, budget_max: 15000000, property_type: "APARTMENT",
  }));
  assert.ok(result.url.includes("regionid=3&section=43,47"));
  assert.ok(result.url.includes("price=$1200_$1500"));
  assert.ok(result.url.includes("shape=1"));
});

test("商圈地名選定縣市後作為搜尋關鍵字", () => {
  const unresolved = testedExports.build591Search(lead({ location: "逢甲", budget_max: 6000000 }));
  assert.equal(unresolved.resolvedCity, "");
  const result = testedExports.build591Search(lead({ location: "逢甲", budget_max: 6000000 }), "台中市");
  assert.ok(result.url.includes("regionid=8"));
  assert.ok(result.url.includes("keywords=%E9%80%A2%E7%94%B2"));
  assert.ok(result.url.includes("price=$_$600"));
});

test("現有範例客戶的地區都有搜尋入口", () => {
  for (const location of ["北屯", "南屯", "西屯", "三重", "大里"]) {
    assert.ok(testedExports.build591Search(lead({ location })).resolvedCity, location);
  }
  for (const location of ["中山區", "南區", "西區", "北區", "逢甲", "中興大學", "七期", "文心路"]) {
    const result = testedExports.build591Search(lead({ location }));
    assert.ok(result.cityChoices.length >= 2, location);
    assert.ok(testedExports.build591Search(lead({ location }), result.cityChoices[0]).resolvedCity, location);
  }
});
