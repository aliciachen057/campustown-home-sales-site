export const MIN_VALID_SALE_PRICE = 10000;
export const MAX_VALID_SALE_PRICE = 5000000;

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  const content = text.replace(/^\uFEFF/, "");

  for (let index = 0; index < content.length; index += 1) {
    const character = content[index];
    const nextCharacter = content[index + 1];

    if (character === '"' && quoted && nextCharacter === '"') {
      field += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && nextCharacter === "\n") {
        index += 1;
      }
      row.push(field);
      if (row.some((value) => value !== "")) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  if (quoted) {
    throw new Error("The CSV contains an unterminated quoted field.");
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    if (row.some((value) => value !== "")) {
      rows.push(row);
    }
  }

  const headers = rows.shift();
  if (!headers || headers.length === 0) {
    throw new Error("The CSV does not contain a header row.");
  }
  if (new Set(headers).size !== headers.length) {
    throw new Error("The CSV contains duplicate column names.");
  }

  return rows.map((values, index) => {
    if (values.length !== headers.length) {
      throw new Error(
        `CSV record ${index + 2} has ${values.length} fields; expected ${headers.length}.`
      );
    }
    return Object.fromEntries(headers.map((header, column) => [header, values[column]]));
  });
}

function parseIsoDate(value) {
  if (typeof value !== "string" || value.trim() === "") {
    return null;
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const timestamp = Date.UTC(year, month - 1, day);
  const date = new Date(timestamp);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, timestamp };
}

export function calculateDaysOnMarket(listDate, contractDate) {
  const listed = parseIsoDate(listDate);
  const contracted = parseIsoDate(contractDate);
  if (!listed || !contracted) {
    return null;
  }

  return Math.round((contracted.timestamp - listed.timestamp) / MILLISECONDS_PER_DAY);
}

export function prepareDataset(rows) {
  const allRows = rows.map((row) => {
    const rawPrice = row.sale_price?.trim() ?? "";
    const parsedPrice = rawPrice === "" ? Number.NaN : Number(rawPrice);
    const saleDate = parseIsoDate(row.sale_date);
    const city = row.city?.trim() ?? "";
    const state = row.state?.trim() ?? "";

    return {
      ...row,
      salePrice: Number.isFinite(parsedPrice) ? parsedPrice : null,
      cityLabel: city && state ? `${city}, ${state}` : null,
      daysOnMarket: calculateDaysOnMarket(row.list_date, row.contract_date),
      saleYear: saleDate?.year ?? null,
      saleMonth: saleDate?.month ?? null
    };
  });

  const validPriceRows = allRows.filter((row) =>
    row.salePrice !== null &&
    row.salePrice >= MIN_VALID_SALE_PRICE &&
    row.salePrice <= MAX_VALID_SALE_PRICE
  );

  return { allRows, validPriceRows };
}

export function median(values) {
  const numbers = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (numbers.length === 0) {
    return null;
  }

  const middle = Math.floor(numbers.length / 2);
  return numbers.length % 2 === 0
    ? (numbers[middle - 1] + numbers[middle]) / 2
    : numbers[middle];
}

export function mean(values) {
  const numbers = values.filter(Number.isFinite);
  if (numbers.length === 0) {
    return null;
  }
  return numbers.reduce((total, value) => total + value, 0) / numbers.length;
}

export function minimum(values) {
  const numbers = values.filter(Number.isFinite);
  return numbers.length === 0 ? null : Math.min(...numbers);
}

export function maximum(values) {
  const numbers = values.filter(Number.isFinite);
  return numbers.length === 0 ? null : Math.max(...numbers);
}

export function summarizeByGroup(rows, groupKey, valueKey, statistic = median) {
  const groups = new Map();
  rows.forEach((row) => {
    const group = row[groupKey];
    if (group === null || group === undefined || group === "") {
      return;
    }
    if (!groups.has(group)) {
      groups.set(group, []);
    }
    groups.get(group).push(row[valueKey]);
  });

  return [...groups.entries()].map(([group, values]) => {
    const usableValues = values.filter(Number.isFinite);
    return {
      group,
      value: statistic(usableValues),
      count: usableValues.length
    };
  });
}

export function findTiedHighest(rows, valueKey) {
  const values = rows.map((row) => row[valueKey]).filter(Number.isFinite);
  if (values.length === 0) {
    return [];
  }
  const highest = values.reduce((current, value) => Math.max(current, value), -Infinity);
  return rows.filter((row) => row[valueKey] === highest);
}

export function uniqueValues(rows, key) {
  return [...new Set(rows
    .map((row) => row[key])
    .filter((value) => value !== null && value !== undefined && value !== ""))];
}
