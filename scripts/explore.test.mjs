import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  calculateExploreResults,
  filterExploreRows,
  getExploreBounds,
  MAX_VALID_SALE_PRICE,
  MIN_VALID_SALE_PRICE,
  parseCsv,
  prepareDataset
} from "./data_processing.mjs";
import {
  parseExploreUrlState,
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
