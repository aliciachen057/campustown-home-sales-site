import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateQ7Results,
  calculateQ8Results,
  calculateQ9Results,
  calculateQ10Results,
  calculateQuestionResults,
  calculateDaysOnMarket,
  createHistogram,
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

test("Q7 uses exact bedroom counts, valid prices, city-state groups, and tied medians", () => {
  const prepared = prepareDataset([
    { listing_id: "1", city: "Alpha", state: "AA", sale_price: "10000", beds: "2" },
    { listing_id: "2", city: "Alpha", state: "AA", sale_price: "30000", beds: "2" },
    { listing_id: "3", city: "Alpha", state: "AA", sale_price: "90000", beds: "3" },
    { listing_id: "4", city: "Beta", state: "BB", sale_price: "15000", beds: "2" },
    { listing_id: "5", city: "Beta", state: "BB", sale_price: "25000", beds: "2" },
    { listing_id: "6", city: "Gamma", state: "CC", sale_price: "20000", beds: "3" },
    { listing_id: "7", city: "Gamma", state: "CC", sale_price: "5000001", beds: "2" }
  ]);
  const result = calculateQ7Results(prepared, 2);

  assert.deepEqual(result.cities, [
    { cityLabel: "Alpha, AA", medianSalePrice: 20000, sales: 2 },
    { cityLabel: "Beta, BB", medianSalePrice: 20000, sales: 2 },
    { cityLabel: "Gamma, CC", medianSalePrice: null, sales: 0 }
  ]);
  assert.deepEqual(result.winningCities.map((city) => city.cityLabel),
    ["Alpha, AA", "Beta, BB"]);
  assert.throws(() => calculateQ7Results(prepared, -1), RangeError);
});

test("Q8 includes both selected endpoints and zero-day sales within the valid-price scope", () => {
  const { validPriceRows } = prepareDataset([
    { city: "Alpha", state: "AA", sale_price: "10000",
      list_date: "2025-01-01", contract_date: "2025-01-01" },
    { city: "Alpha", state: "AA", sale_price: "300000",
      list_date: "2025-01-01", contract_date: "2025-01-06" },
    { city: "Beta", state: "BB", sale_price: "300000",
      list_date: "2025-01-01", contract_date: "2025-01-01" },
    { city: "Beta", state: "BB", sale_price: "5000000",
      list_date: "2025-01-01", contract_date: "2025-01-05" },
    { city: "Beta", state: "BB", sale_price: "5000000",
      list_date: "", contract_date: "2025-01-05" },
    { city: "Gamma", state: "CC", sale_price: "10000",
      list_date: "", contract_date: "2025-01-02" },
    { city: "Gamma", state: "CC", sale_price: "9999",
      list_date: "2025-01-01", contract_date: "2025-01-02" },
    { city: "Gamma", state: "CC", sale_price: "5000001",
      list_date: "2025-01-01", contract_date: "2025-01-02" }
  ]);
  const result = calculateQ8Results(validPriceRows, 10000, 300000);
  assert.deepEqual(result.cities, [
    { cityLabel: "Alpha, AA", medianDays: 2.5, sales: 2 },
    { cityLabel: "Beta, BB", medianDays: 0, sales: 1 },
    { cityLabel: "Gamma, CC", medianDays: null, sales: 0 }
  ]);
  assert.deepEqual(result.winningCities.map((city) => city.cityLabel), ["Beta, BB"]);

  const rangeAboveStandard = calculateQ8Results(validPriceRows, 5000000, 10000000);
  assert.equal(rangeAboveStandard.eligibleSales, 1);
  assert.equal(rangeAboveStandard.cities.find((city) => city.cityLabel === "Beta, BB").sales, 1);
  const empty = calculateQ8Results(validPriceRows, 2000000, 3000000);
  assert.equal(empty.eligibleSales, 0);
  assert.deepEqual(empty.winningCities, []);
  assert.throws(() => calculateQ8Results(validPriceRows, 300000, 10000), RangeError);
  assert.throws(() => calculateQ8Results(validPriceRows, -1, 10000), RangeError);
});

test("Q9 counts every dated sale and returns all months and every busiest-month tie", () => {
  const { allRows } = prepareDataset([
    { city: "Champaign", state: "IL", sale_price: "0", sale_date: "2024-01-03" },
    { city: "Champaign", state: "IL", sale_price: "81000000", sale_date: "2024-01-30" },
    { city: "Champaign", state: "IL", sale_price: "10000", sale_date: "2024-03-01" },
    { city: "Champaign", state: "IL", sale_price: "5000001", sale_date: "2024-03-31" },
    { city: "Champaign", state: "IL", sale_price: "50000", sale_date: "" },
    { city: "Davis", state: "CA", sale_price: "100000", sale_date: "2025-02-01" }
  ]);
  const result = calculateQ9Results(allRows, "Champaign, IL", 2024);
  assert.equal(result.monthlySales.length, 12);
  assert.deepEqual(result.monthlySales.map((month) => month.sales),
    [2, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(result.totalSales, 4);
  assert.equal(result.busiestCount, 2);
  assert.deepEqual(result.busiestMonths.map((month) => month.month), [1, 3]);

  const noSales = calculateQ9Results(allRows, "Champaign, IL", 2025);
  assert.equal(noSales.totalSales, 0);
  assert.deepEqual(noSales.busiestMonths, []);
});

test("Q10 applies inclusive budget and bedroom boundaries and excludes missing distances only from the median", () => {
  const { validPriceRows } = prepareDataset([
    { city: "A", state: "AA", university: "Campus A", sale_price: "400000",
      beds: "3", miles_to_campus: "1" },
    { city: "A", state: "AA", university: "Campus A", sale_price: "300000",
      beds: "4", miles_to_campus: "3" },
    { city: "A", state: "AA", university: "Campus A", sale_price: "400000",
      beds: "3", miles_to_campus: "" },
    { city: "A", state: "AA", university: "Campus A", sale_price: "400000",
      beds: "2", miles_to_campus: "0.5" },
    { city: "A", state: "AA", university: "Campus A", sale_price: "5000001",
      beds: "5", miles_to_campus: "0.2" },
    { city: "B", state: "BB", university: "Campus B", sale_price: "100000",
      beds: "5", miles_to_campus: "0.2" }
  ]);
  const result = calculateQ10Results(validPriceRows, "Campus A", 400000, 3);
  assert.equal(result.qualifyingSales, 3);
  assert.equal(result.distanceSales, 2);
  assert.equal(result.missingDistanceSales, 1);
  assert.equal(result.medianDistance, 2);
  assert.deepEqual(result.distances, [1, 3]);

  const aboveStandardBudget = calculateQ10Results(validPriceRows, "Campus A", 10000000, 3);
  assert.equal(aboveStandardBudget.qualifyingSales, 3);
  const noSales = calculateQ10Results(validPriceRows, "Campus A", 200000, 3);
  assert.equal(noSales.qualifyingSales, 0);
  assert.equal(noSales.medianDistance, null);
  assert.throws(() => calculateQ10Results(validPriceRows, "Campus A", -1, 3), RangeError);
  assert.throws(() => calculateQ10Results(validPriceRows, "Campus A", 400000, 2.5), RangeError);
});

test("histogram includes the maximum endpoint and handles equal values and no data", () => {
  const bins = createHistogram([1, 2, 3, 4], 3);
  assert.equal(bins.reduce((total, bin) => total + bin.sales, 0), 4);
  assert.equal(bins.at(-1).sales, 2);
  assert.deepEqual(createHistogram([2, 2, 2]), [{ start: 1.5, end: 2.5, sales: 3 }]);
  assert.deepEqual(createHistogram([]), []);
});
