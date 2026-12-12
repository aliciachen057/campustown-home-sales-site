import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  aggregateExploreMapCities,
  calculateExploreMarketComparison,
  calculateExploreResults,
  filterExploreRows,
  getExploreBounds,
  MAX_VALID_SALE_PRICE,
  MIN_VALID_SALE_PRICE,
  parseCsv,
  prepareDataset,
  sortExploreCityResults,
  summarizeExploreCityResults
} from "./data_processing.mjs";
import {
  clearExploreFilter,
  parseExploreComparisonUrlState,
  parseExploreUrlState,
  serializeExploreComparisonState,
  serializeExploreFilters
} from "./explore_dashboard.mjs";

function row(overrides = {}) {
  return {
    city: "Alpha",
    state: "AA",
    university: "Campus A",
    sale_price: "10000",
    sale_date: "2025-01-15",
    list_date: "2025-01-01",
    contract_date: "2025-01-05",
    beds: "2",
    miles_to_campus: "1",
    living_area_sqft: "500",
    has_garage: "1",
    has_basement: "1",
    has_fireplace: "1",
    ...overrides
  };
}

function defaultFilters(bounds) {
  return {
    campus: "",
    city: "",
    year: null,
    bedrooms: null,
    minimumPrice: MIN_VALID_SALE_PRICE,
    maximumPrice: MAX_VALID_SALE_PRICE,
    minimumDistance: bounds.distance.minimum,
    maximumDistance: bounds.distance.maximum,
    minimumLivingArea: bounds.livingArea.minimum,
    maximumLivingArea: bounds.livingArea.maximum,
    garage: "any",
    basement: "any",
    fireplace: "any"
  };
}

test("active-filter removal resets only the requested control and restores range bounds", () => {
  const data = prepareDataset([row()]);
  const bounds = getExploreBounds(data.validPriceRows);
  const filters = {
    ...defaultFilters(bounds),
    campus: "Campus A",
    city: "Alpha, AA",
    year: 2025,
    bedrooms: 2,
    minimumPrice: 20000,
    maximumPrice: 30000,
    minimumDistance: 0.5,
    maximumDistance: 2,
    minimumLivingArea: 250,
    maximumLivingArea: 750,
    garage: "unknown"
  };

  assert.deepEqual(clearExploreFilter(filters, "city", bounds), {
    ...filters,
    city: ""
  });
  assert.deepEqual(clearExploreFilter(filters, "price", bounds), {
    ...filters,
    minimumPrice: MIN_VALID_SALE_PRICE,
    maximumPrice: MAX_VALID_SALE_PRICE
  });
  assert.deepEqual(clearExploreFilter(filters, "distance", bounds), {
    ...filters,
    minimumDistance: bounds.distance.minimum,
    maximumDistance: bounds.distance.maximum
  });
  assert.deepEqual(clearExploreFilter(filters, "livingArea", bounds), {
    ...filters,
    minimumLivingArea: bounds.livingArea.minimum,
    maximumLivingArea: bounds.livingArea.maximum
  });
  assert.deepEqual(clearExploreFilter(filters, "garage", bounds), {
    ...filters,
    garage: "any"
  });
  assert.throws(() => clearExploreFilter(filters, "unsupported", bounds), RangeError);
});

test("default Explore filters include all 35,371 valid-price sales", async () => {
  const csv = await readFile(
    new URL("../data/college_town_home_sales.csv", import.meta.url), "utf8"
  );
  const data = prepareDataset(parseCsv(csv));
  const bounds = getExploreBounds(data.validPriceRows);
  const result = calculateExploreResults(
    data.validPriceRows, defaultFilters(bounds), bounds
  );
  assert.equal(result.sales, 35371);
  assert.equal(result.sales, data.validPriceRows.length);
});

test("campus, city, year, exact bedrooms and inclusive price filters intersect", () => {
  const data = prepareDataset([
    row({ listing_id: "1", sale_price: "10000", sale_date: "2024-01-15" }),
    row({ listing_id: "2", sale_price: "5000000", sale_date: "2025-01-15" }),
    row({ listing_id: "3", sale_price: "20000", city: "Beta", state: "BB",
      sale_date: "2025-01-15" }),
    row({ listing_id: "4", sale_price: "30000", university: "Campus B",
      city: "Beta", state: "BB", sale_date: "2025-01-15" }),
    row({ listing_id: "5", sale_price: "40000", beds: "3",
      sale_date: "2025-01-15" })
  ]);
  const bounds = getExploreBounds(data.validPriceRows);
  const filters = {
    ...defaultFilters(bounds),
    campus: "Campus A",
    city: "Alpha, AA",
    year: 2025,
    bedrooms: 2,
    minimumPrice: 5000000,
    maximumPrice: 5000000
  };
  assert.deepEqual(
    filterExploreRows(data.validPriceRows, filters, bounds)
      .map((sale) => sale.listing_id),
    ["2"]
  );
  filters.year = 2024;
  assert.deepEqual(
    filterExploreRows(data.validPriceRows, filters, bounds)
      .map((sale) => sale.listing_id),
    []
  );
  filters.year = null;
  filters.minimumPrice = 10000;
  filters.maximumPrice = 10000;
  assert.deepEqual(
    filterExploreRows(data.validPriceRows, filters, bounds)
      .map((sale) => sale.listing_id),
    ["1"]
  );
});

test("inactive ranges retain missing values; metrics omit missing and invalid areas", () => {
  const data = prepareDataset([
    row({ listing_id: "1", miles_to_campus: "", living_area_sqft: "" }),
    row({ listing_id: "2", sale_price: "20000", miles_to_campus: "2",
      living_area_sqft: "1000" }),
    row({ listing_id: "3", sale_price: "30000", miles_to_campus: "3",
      living_area_sqft: "1500" })
  ]);
  const bounds = getExploreBounds(data.validPriceRows);
  const filters = defaultFilters(bounds);
  const all = calculateExploreResults(data.validPriceRows, filters, bounds);
  assert.equal(all.sales, 3);
  assert.equal(all.medianDistance, 2.5);
  assert.equal(all.medianPricePerSquareFoot, 20);

  filters.maximumDistance = 2;
  assert.deepEqual(
    filterExploreRows(data.validPriceRows, filters, bounds)
      .map((sale) => sale.listing_id),
    ["2"]
  );
  filters.maximumDistance = bounds.distance.maximum;
  filters.minimumLivingArea = 1000;
  assert.deepEqual(
    filterExploreRows(data.validPriceRows, filters, bounds)
      .map((sale) => sale.listing_id),
    ["1", "2", "3"]
  );
  filters.minimumLivingArea = 1500;
  assert.deepEqual(
    filterExploreRows(data.validPriceRows, filters, bounds)
      .map((sale) => sale.listing_id),
    ["3"]
  );
});

test("garage, basement and fireplace each distinguish yes, no and unknown", () => {
  const data = prepareDataset([
    row({ listing_id: "yes", has_garage: "1", has_basement: "1",
      has_fireplace: "1" }),
    row({ listing_id: "no", has_garage: "0", has_basement: "0",
      has_fireplace: "0" }),
    row({ listing_id: "unknown", has_garage: "", has_basement: " ",
      has_fireplace: null }),
    row({ listing_id: "unexpected", has_garage: "reported",
      has_basement: "unknown", has_fireplace: "2" })
  ]);
  const bounds = getExploreBounds(data.validPriceRows);
  const filters = defaultFilters(bounds);
  assert.equal(calculateExploreResults(data.validPriceRows, filters, bounds).sales, 4);
  for (const feature of ["garage", "basement", "fireplace"]) {
    filters[feature] = "yes";
    assert.deepEqual(
      filterExploreRows(data.validPriceRows, filters, bounds)
        .map((sale) => sale.listing_id),
      ["yes"]
    );
    filters[feature] = "no";
    assert.deepEqual(
      filterExploreRows(data.validPriceRows, filters, bounds)
        .map((sale) => sale.listing_id),
      ["no"]
    );
    filters[feature] = "unknown";
    assert.deepEqual(
      filterExploreRows(data.validPriceRows, filters, bounds)
        .map((sale) => sale.listing_id),
      ["unknown", "unexpected"]
    );
    filters[feature] = "any";
  }
});

test("empty results return unavailable metrics and empty chart data", () => {
  const data = prepareDataset([row()]);
  const bounds = getExploreBounds(data.validPriceRows);
  const filters = {
    ...defaultFilters(bounds),
    minimumPrice: 20000,
    maximumPrice: 30000
  };
  const result = calculateExploreResults(data.validPriceRows, filters, bounds);
  assert.equal(result.sales, 0);
  assert.equal(result.medianSalePrice, null);
  assert.equal(result.medianDaysOnMarket, null);
  assert.equal(result.medianDistance, null);
  assert.equal(result.medianPricePerSquareFoot, null);
  assert.deepEqual(result.medianPriceByCity, []);
  assert.deepEqual(result.salePriceDistribution, []);
  assert.ok(result.monthlySales.every((month) => month.sales === 0));
});

test("map city locations use medians of valid coordinate pairs without dropping sales", async () => {
  const csv = await readFile(
    new URL("../data/college_town_home_sales.csv", import.meta.url), "utf8"
  );
  const data = prepareDataset(parseCsv(csv));
  const cities = aggregateExploreMapCities(data.allRows, data.validPriceRows);
  assert.equal(cities.length, 18);
  const cityResults = summarizeExploreCityResults(data.validPriceRows);
  assert.equal(cityResults.length, 18);
  assert.equal(cityResults.reduce((total, city) => total + city.sales, 0), 35371);
  assert.ok(cities.every((city) =>
    Number.isFinite(city.latitude) && Number.isFinite(city.longitude) &&
    city.latitude >= -90 && city.latitude <= 90 &&
    city.longitude >= -180 && city.longitude <= 180
  ));

  const synthetic = prepareDataset([
    row({ listing_id: "1", latitude: "40", longitude: "-90" }),
    row({ listing_id: "2", latitude: "42", longitude: "-92" }),
    row({ listing_id: "3", latitude: "91", longitude: "-94" })
  ]);
  const location = aggregateExploreMapCities(
    synthetic.allRows, synthetic.validPriceRows
  )[0];
  assert.deepEqual([location.latitude, location.longitude], [41, -91]);
  assert.equal(location.sales, 3);
  assert.equal(location.medianSalePrice, 10000);
});

test("market comparisons apply non-geographic filters equally and report empty markets", () => {
  const data = prepareDataset([
    row({ listing_id: "a1", city: "Alpha", state: "AA", university: "Campus A",
      sale_price: "100000", living_area_sqft: "1000", miles_to_campus: "1",
      sale_date: "2024-01-15" }),
    row({ listing_id: "a2", city: "Alpha", state: "AA", university: "Campus A",
      sale_price: "200000", living_area_sqft: "2000", miles_to_campus: "2",
      list_date: "", contract_date: "" }),
    row({ listing_id: "b1", city: "Beta", state: "BB", university: "Campus B",
      sale_price: "300000", living_area_sqft: "3000", miles_to_campus: "3" }),
    row({ listing_id: "b2", city: "Beta", state: "BB", university: "Campus B",
      sale_price: "400000", living_area_sqft: "0", miles_to_campus: "4",
      has_garage: "0" })
  ]);
  const bounds = getExploreBounds(data.validPriceRows);
  const filters = {
    ...defaultFilters(bounds),
    campus: "Campus A",
    city: "Alpha, AA",
    garage: "yes"
  };
  const cities = calculateExploreMarketComparison(
    data.validPriceRows, filters, "city", "Alpha, AA", "Beta, BB", bounds
  );
  assert.equal(cities.locationA.sales, 2);
  assert.equal(cities.locationA.medianSalePrice, 150000);
  assert.equal(cities.locationA.medianDaysOnMarket, 4);
  assert.equal(cities.locationA.medianDistance, 1.5);
  assert.equal(cities.locationA.medianLivingArea, 1500);
  assert.equal(cities.locationA.medianPricePerSquareFoot, 100);
  assert.equal(cities.locationB.sales, 1);
  assert.equal(cities.locationB.medianSalePrice, 300000);

  const campuses = calculateExploreMarketComparison(
    data.validPriceRows, filters, "campus", "Campus A", "Campus B", bounds
  );
  assert.equal(campuses.locationA.sales, 2);
  assert.equal(campuses.locationB.sales, 1);

  const oneMarket = calculateExploreMarketComparison(
    data.validPriceRows, { ...filters, year: 2024 },
    "city", "Alpha, AA", "Beta, BB", bounds
  );
  assert.equal(oneMarket.locationA.sales, 1);
  assert.equal(oneMarket.locationB.sales, 0);
  assert.equal(oneMarket.locationB.medianSalePrice, null);

  const noMatches = calculateExploreMarketComparison(
    data.validPriceRows, { ...filters, year: 2099 },
    "city", "Alpha, AA", "Beta, BB", bounds
  );
  assert.equal(noMatches.locationA.sales, 0);
  assert.equal(noMatches.locationA.medianSalePrice, null);
  assert.equal(noMatches.locationB.medianPricePerSquareFoot, null);
});

test("city results aggregate filtered sales and sort numerically with missing values last", () => {
  const alphaSales = Array.from({ length: 10 }, (_, index) =>
    row({
      listing_id: `alpha-${index}`,
      city: "Alpha",
      state: "AA",
      university: "Campus A",
      sale_price: index === 9 ? "400000" : "200000",
      living_area_sqft: "1000"
    })
  );
  const data = prepareDataset([
    ...alphaSales,
    row({ listing_id: "1", city: "Zulu", state: "ZZ", university: "Campus Z",
      sale_price: "200000", living_area_sqft: "1000" }),
    row({ listing_id: "3", city: "Beta", state: "BB", university: "Campus B",
      sale_price: "100000", living_area_sqft: "0", list_date: "", contract_date: "" })
  ]);
  const results = summarizeExploreCityResults(data.validPriceRows);
  assert.deepEqual(
    sortExploreCityResults(results, "cityLabel", "asc").map((item) => item.cityLabel),
    ["Alpha, AA", "Beta, BB", "Zulu, ZZ"]
  );
  assert.deepEqual(
    sortExploreCityResults(results, "sales", "desc").map((item) => item.cityLabel),
    ["Alpha, AA", "Beta, BB", "Zulu, ZZ"]
  );
  assert.deepEqual(
    sortExploreCityResults(results, "sales", "asc").map((item) => item.cityLabel),
    ["Beta, BB", "Zulu, ZZ", "Alpha, AA"]
  );
  assert.deepEqual(
    sortExploreCityResults(results, "medianSalePrice", "asc")
      .map((item) => item.cityLabel),
    ["Beta, BB", "Alpha, AA", "Zulu, ZZ"]
  );
  assert.deepEqual(
    sortExploreCityResults(results, "medianDaysOnMarket", "desc")
      .map((item) => item.cityLabel),
    ["Alpha, AA", "Zulu, ZZ", "Beta, BB"]
  );
  assert.deepEqual(
    sortExploreCityResults(results, "medianDaysOnMarket", "asc")
      .map((item) => item.cityLabel),
    ["Alpha, AA", "Zulu, ZZ", "Beta, BB"]
  );
});

test("Explore rejects price and reversed range values outside its fixed scope", () => {
  const data = prepareDataset([
    row(),
    row({ listing_id: "2", sale_price: "20000", miles_to_campus: "2",
      living_area_sqft: "1000" })
  ]);
  const bounds = getExploreBounds(data.validPriceRows);
  const filters = defaultFilters(bounds);
  filters.minimumPrice = 9999;
  assert.throws(() => filterExploreRows(data.validPriceRows, filters, bounds), RangeError);
  filters.minimumPrice = MIN_VALID_SALE_PRICE;
  filters.minimumDistance = bounds.distance.maximum;
  filters.maximumDistance = bounds.distance.minimum;
  assert.throws(() => filterExploreRows(data.validPriceRows, filters, bounds), RangeError);
  filters.minimumDistance = bounds.distance.minimum;
  filters.maximumDistance = bounds.distance.maximum;
  filters.minimumLivingArea = bounds.livingArea.maximum;
  filters.maximumLivingArea = bounds.livingArea.minimum;
  assert.throws(() => filterExploreRows(data.validPriceRows, filters, bounds), RangeError);
});

test("share URLs preserve every Explore filter and round-trip the same state", () => {
  const data = prepareDataset([
    row({ listing_id: "1", city: "Alpha", state: "AA", university: "Campus A",
      sale_date: "2024-01-15", miles_to_campus: "1", living_area_sqft: "500" }),
    row({ listing_id: "2", city: "Beta", state: "BB", university: "Campus B",
      sale_date: "2025-01-15", miles_to_campus: "2", living_area_sqft: "900" })
  ]);
  const bounds = getExploreBounds(data.validPriceRows);
  const filters = {
    campus: "Campus A",
    city: "Alpha, AA",
    year: 2024,
    bedrooms: 2,
    minimumPrice: 15000,
    maximumPrice: 40000,
    minimumDistance: 1.2,
    maximumDistance: 1.8,
    minimumLivingArea: 600,
    maximumLivingArea: 800,
    garage: "yes",
    basement: "no",
    fireplace: "unknown"
  };
  const query = serializeExploreFilters(filters, bounds, "?keep=ok").toString();
  const restored = parseExploreUrlState(query, data.validPriceRows, bounds);
  assert.deepEqual(restored, filters);
  assert.equal(new URLSearchParams(query).get("keep"), "ok");
});

test("comparison mode and locations round-trip through share URLs", () => {
  const rows = [
    { cityLabel: "Champaign, IL", university: "Illinois" },
    { cityLabel: "Davis, CA", university: "UC Davis" },
    { cityLabel: "Urbana, IL", university: "Illinois" },
    { cityLabel: "Lafayette, IN", university: "Purdue" }
  ];
  const initial = parseExploreComparisonUrlState("", rows);
  assert.deepEqual(initial, {
    mode: "city",
    locationA: "Champaign, IL",
    locationB: "Davis, CA"
  });
  const query = serializeExploreComparisonState({
    mode: "campus",
    locationA: "Illinois",
    locationB: "Purdue"
  }, "?existing=value").toString();
  assert.equal(new URLSearchParams(query).get("existing"), "value");
  assert.deepEqual(parseExploreComparisonUrlState(query, rows), {
    mode: "campus",
    locationA: "Illinois",
    locationB: "Purdue"
  });
  assert.deepEqual(parseExploreComparisonUrlState(
    "?compareMode=invalid&compareA=unknown&compareB=unknown", rows
  ), initial);
});

test("invalid and conflicting share URL values safely fall back to defaults", () => {
  const data = prepareDataset([
    row({ listing_id: "1", city: "Alpha", state: "AA", university: "Campus A" }),
    row({ listing_id: "2", city: "Beta", state: "BB", university: "Campus B",
      miles_to_campus: "2", living_area_sqft: "900" })
  ]);
  const bounds = getExploreBounds(data.validPriceRows);
  const restored = parseExploreUrlState(
    "?exploreCampus=Campus+A&exploreCity=Beta%2C+BB&exploreYear=2099" +
      "&exploreBedrooms=-2&exploreMinPrice=9999&exploreMaxPrice=5000001" +
      "&exploreMinDistance=100&exploreGarage=maybe",
    data.validPriceRows,
    bounds
  );
  assert.equal(restored.campus, "Campus A");
  assert.equal(restored.city, "");
  assert.equal(restored.year, "");
  assert.equal(restored.bedrooms, "");
  assert.equal(restored.minimumPrice, MIN_VALID_SALE_PRICE);
  assert.equal(restored.maximumPrice, MAX_VALID_SALE_PRICE);
  assert.equal(restored.minimumDistance, bounds.distance.minimum);
  assert.equal(restored.maximumDistance, bounds.distance.maximum);
  assert.equal(restored.garage, "any");
});
