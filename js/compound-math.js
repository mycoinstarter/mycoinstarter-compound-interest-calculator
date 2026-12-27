// Nominal annual rate with equivalent monthly growth between compounding dates.
function project({initial, monthly, years, rate, frequency, increase, inflation}) {
    const valid = (x, min, max) => Number.isFinite(x) && x >= min && x <= max;
    if (!valid(initial,0,1e9) || !valid(monthly,0,1e7) || !Number.isInteger(years) ||
        !valid(years,1,80) || !valid(rate,-50,50) || ![1,2,4,12,365].includes(frequency) ||
        !valid(increase,0,20) || !valid(inflation,-5,30)) throw new RangeError('Invalid projection inputs');

    const factor = (1 + rate / (100 * frequency)) ** (frequency / 12);
    let balance = initial, paid = initial, deposit = monthly;
    const rows = [];
    for (let year = 0; year <= years; year++) {
        if (year) {
            for (let month = 0; month < 12; month++) {
                balance = balance * factor + deposit;
                paid += deposit;
            }
            deposit *= 1 + increase / 100;
        }
        rows.push({year, paid, balance, gain: balance - paid, real: balance / (1 + inflation / 100) ** year});
    }
    return rows;
}

// Classic script for offline file:// use, CommonJS export for Node tests.
if (typeof module !== "undefined" && module.exports) module.exports = {project};
else globalThis.MyCoinStarterMath = Object.freeze({project});
