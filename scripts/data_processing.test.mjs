import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateQuestionResults,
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

test("Q2 compares every sale by city and state without applying the price rule", () => {
  const { allRows, validPriceRows } = prepareDataset([
    { city: "Same", state: "AA", sale_price: "10000", university: "Campus A" },
    { city: "Same", state: "AA", sale_price: "90000", university: "Campus A" },
    { city: "Same", state: "BB", sale_price: "20000", university: "Campus B" }
  ]);
  const { q2 } = calculateQuestionResults({ allRows, validPriceRows });

  assert.deepEqual(q2, [
    {
      cityLabel: "Same, AA", meanPrice: 50000, medianPrice: 50000, gapPercent: 0,
      maximumPrice: 90000, sales: 2
    },
    {
      cityLabel: "Same, BB", meanPrice: 20000, medianPrice: 20000, gapPercent: 0,
      maximumPrice: 20000, sales: 1
    }
  ]);
});

test("Q3 ranks all rows and valid-price rows separately, retaining inclusive bounds", () => {
  const { allRows, validPriceRows } = prepareDataset([
    { city: "Alpha", state: "AA", sale_price: "10000", university: "Campus A" },
    { city: "Alpha", state: "AA", sale_price: "8100000", university: "Campus A" },
    { city: "Beta", state: "BB", sale_price: "100000", university: "Campus B" },
    { city: "Beta", state: "BB", sale_price: "100000", university: "Campus B" },
    { city: "Gamma", state: "CC", sale_price: "5000000", university: "Campus C" },
    { city: "Outside", state: "DD", sale_price: "9999", university: "Campus D" },
    { city: "Outside", state: "DD", sale_price: "5000001", university: "Campus D" }
  ]);
  const { q3 } = calculateQuestionResults({ allRows, validPriceRows });

  assert.equal(validPriceRows.length, 4);
  assert.deepEqual(q3.map((city) => [
    city.cityLabel, city.allRowsRank, city.validPriceRank
  ]), [
    ["Gamma, CC", 1, 1],
    ["Alpha, AA", 2, 3],
    ["Outside, DD", 3, null],
    ["Beta, BB", 4, 2]
  ]);
});

test("Q4 derives sale years and calculates campus median-price change", () => {
  const { allRows, validPriceRows } = prepareDataset([
    { city: "A", state: "AA", university: "Campus A", sale_price: "10000",
      sale_date: "2024-01-01" },
    { city: "A", state: "AA", university: "Campus A", sale_price: "20000",
      sale_date: "2024-02-01" },
    { city: "A", state: "AA", university: "Campus A", sale_price: "30000",
      sale_date: "2025-01-01" },
    { city: "A", state: "AA", university: "Campus A", sale_price: "50000",
      sale_date: "2025-02-01" },
    { city: "A", state: "AA", university: "Campus A", sale_price: "9000",
      sale_date: "2025-03-01" },
    { city: "B", state: "BB", university: "Campus B", sale_price: "30000",
      sale_date: "2024-03-01" }
  ]);
  const { q4 } = calculateQuestionResults({ allRows, validPriceRows });

  assert.deepEqual(q4, [{
    university: "Campus A",
    median2024: 15000,
    median2025: 40000,
    changePercent: (25000 / 15000) * 100
  }, {
    university: "Campus B",
    median2024: 30000,
    median2025: null,
    changePercent: null
  }]);
});

test("Q5 omits missing dates but keeps legitimate zero-day sales", () => {
  const { allRows, validPriceRows } = prepareDataset([
    { city: "A", state: "AA", university: "Campus A", sale_price: "10000",
      list_date: "2025-01-01", contract_date: "2025-01-01" },
    { city: "A", state: "AA", university: "Campus A", sale_price: "20000",
      list_date: "2025-01-01", contract_date: "2025-01-05" },
    { city: "A", state: "AA", university: "Campus A", sale_price: "30000",
      list_date: "", contract_date: "2025-01-10" },
    { city: "B", state: "BB", university: "Campus B", sale_price: "40000",
      list_date: "", contract_date: "" }
  ]);
  const { q5 } = calculateQuestionResults({ allRows, validPriceRows });

  assert.deepEqual(q5, [
    { university: "Campus A", medianDays: 2, sales: 2 },
    { university: "Campus B", medianDays: null, sales: 0 }
  ]);
});

test("Q6 sums only records with positive tax below ten percent of price", () => {
  const { allRows, validPriceRows } = prepareDataset([
    { city: "A", state: "AA", university: "Campus A", sale_price: "10000",
      tax_annual_amount: "999" },
    { city: "A", state: "AA", university: "Campus A", sale_price: "5000000",
      tax_annual_amount: "499999" },
    { city: "A", state: "AA", university: "Campus A", sale_price: "40000",
      tax_annual_amount: "4000" },
    { city: "A", state: "AA", university: "Campus A", sale_price: "10000",
      tax_annual_amount: "0" },
    { city: "A", state: "AA", university: "Campus A", sale_price: "10000",
      tax_annual_amount: "1000" },
    { city: "B", state: "BB", university: "Campus B", sale_price: "100000",
      tax_annual_amount: "0" }
  ]);
  const { q6 } = calculateQuestionResults({ allRows, validPriceRows });

  assert.deepEqual(q6, [{
    university: "Campus A",
    totalTax: 500998,
    totalSalePrice: 5010000,
    taxBurdenPercent: (500998 / 5010000) * 100,
    sales: 2
  }, {
    university: "Campus B",
    totalTax: 0,
    totalSalePrice: 0,
    taxBurdenPercent: null,
    sales: 0
  }]);
});

test("Q2-Q6 remain based on the full prepared datasets, not the selected city", () => {
  const prepared = prepareDataset([
    { city: "Alpha", state: "AA", university: "Campus A", sale_price: "10000",
      sale_date: "2024-01-01", list_date: "2024-01-01", contract_date: "2024-01-02",
      tax_annual_amount: "100" },
    { city: "Beta", state: "BB", university: "Campus B", sale_price: "20000",
      sale_date: "2025-01-01", list_date: "2025-01-01", contract_date: "2025-01-03",
      tax_annual_amount: "200" }
  ]);
  const resultsBeforeSelection = calculateQuestionResults(prepared);
  const q1DetailRows = prepared.validPriceRows
    .filter((row) => row.cityLabel === "Alpha, AA");
  assert.equal(q1DetailRows.length, 1);

  assert.deepEqual(calculateQuestionResults(prepared), resultsBeforeSelection);
  assert.deepEqual(resultsBeforeSelection.q2.map((city) => city.cityLabel),
    ["Alpha, AA", "Beta, BB"]);
  assert.equal(resultsBeforeSelection.q3.length, 2);
  assert.equal(resultsBeforeSelection.q4.length, 2);
  assert.equal(resultsBeforeSelection.q5.length, 2);
  assert.equal(resultsBeforeSelection.q6.length, 2);
});
