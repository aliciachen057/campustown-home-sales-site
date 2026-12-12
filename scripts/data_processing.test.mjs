import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateDaysOnMarket,
  findTiedHighest,
  maximum,
  mean,
  median,
  minimum,
  parseCsv,
  prepareDataset,
  summarizeByGroup,
  uniqueValues
} from "./data_processing.mjs";

test("CSV parser keeps identifier-like values as text and handles quoted fields", () => {
  const rows = parseCsv(
    '\uFEFFlisting_id,zipcode,county_fips,parcel_number,address_street\r\n' +
    'L1,02108,01234,0005,"1 Main St, Unit 2"\r\n'
  );
  assert.equal(rows[0].zipcode, "02108");
  assert.equal(rows[0].county_fips, "01234");
  assert.equal(rows[0].parcel_number, "0005");
  assert.equal(rows[0].address_street, "1 Main St, Unit 2");
});

test("dataset preparation preserves all rows, applies inclusive bounds, and derives dates", () => {
  const rows = [
    { listing_id: "1", city: "Alpha", state: "AA", university: "Campus A",
      sale_price: "10000", list_date: "2025-01-30", contract_date: "2025-02-02",
      sale_date: "2025-03-15", zipcode: "01234" },
    { listing_id: "2", city: "Alpha", state: "AA", university: "Campus A",
      sale_price: "5000000", list_date: "", contract_date: "2025-02-02",
      sale_date: "", zipcode: "01234" },
    { listing_id: "3", city: "Beta", state: "BB", university: "Campus B",
      sale_price: "9999", list_date: "2025-01-01", contract_date: "2025-01-01",
      sale_date: "2025-01-01", zipcode: "01235" },
    { listing_id: "4", city: "Beta", state: "BB", university: "Campus B",
      sale_price: "5000001", list_date: "2025-01-01", contract_date: "2025-01-04",
      sale_date: "2025-01-05", zipcode: "01235" }
  ];

  const { allRows, validPriceRows } = prepareDataset(rows);
  assert.equal(allRows.length, 4);
  assert.deepEqual(validPriceRows.map((row) => row.listing_id), ["1", "2"]);
  assert.equal(allRows[0].cityLabel, "Alpha, AA");
  assert.equal(allRows[0].daysOnMarket, 3);
  assert.equal(allRows[1].daysOnMarket, null);
  assert.equal(allRows[0].saleYear, 2025);
  assert.equal(allRows[0].saleMonth, 3);
  assert.equal(allRows[1].saleYear, null);
  assert.equal(allRows[0].zipcode, "01234");
});

test("statistics omit missing values, support grouped medians, and retain every tied leader", () => {
  assert.equal(median([]), null);
  assert.equal(median([5, null, 1, 3]), 3);
  assert.equal(median([5, 2]), 3.5);
  assert.equal(mean([]), null);
  assert.equal(mean([4, null, 2]), 3);
  assert.equal(minimum([4, null, 2]), 2);
  assert.equal(maximum([4, null, 2]), 4);
  assert.equal(minimum([]), null);

  const summaries = summarizeByGroup([
    { city: "Alpha, AA", price: 4 },
    { city: "Alpha, AA", price: null },
    { city: "Beta, BB", price: 4 },
    { city: "Beta, BB", price: 4 }
  ], "city", "price");
  assert.deepEqual(summaries, [
    { group: "Alpha, AA", value: 4, count: 1 },
    { group: "Beta, BB", value: 4, count: 2 }
  ]);
  assert.deepEqual(findTiedHighest(summaries, "value"), summaries);
  assert.deepEqual(uniqueValues([
    { campus: "Campus A" }, { campus: "Campus A" }, { campus: "" }
  ], "campus"), ["Campus A"]);
});

test("days on market uses both valid ISO dates and preserves negative differences", () => {
  assert.equal(calculateDaysOnMarket("2025-03-02", "2025-03-01"), -1);
  assert.equal(calculateDaysOnMarket("2025-02-30", "2025-03-01"), null);
  assert.equal(calculateDaysOnMarket("", "2025-03-01"), null);
});
