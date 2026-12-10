#!/usr/bin/env node
/* Regression tests for the offline scientific calculator (web/calc.js).
 *
 * Run: node tools/test_calc.mjs
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, "..", "web", "calc.js"), "utf8");

const sandbox = {
  window: {},
  localStorage: {
    getItem: () => null,
    setItem: () => {},
  },
  console,
};
vm.createContext(sandbox);
vm.runInContext(source, sandbox, { filename: "calc.js" });
const calc = sandbox.window.DNCalc;

let passed = 0;
const failures = [];

function eq(expression, expected, mode = "DEG") {
  let actual;
  try {
    actual = calc.calculate(expression, mode);
  } catch (error) {
    actual = "ERROR: " + error.message;
  }
  if (actual === expected) {
    passed += 1;
  } else {
    failures.push(`${expression} [${mode}] → ${actual} (expected ${expected})`);
  }
}

function err(expression, mode = "DEG") {
  let actual;
  try {
    actual = calc.calculate(expression, mode);
  } catch (error) {
    passed += 1;
    return;
  }
  failures.push(`${expression} [${mode}] → ${actual} (expected an error)`);
}

// Arithmetic + precedence
eq("1+2*3", "7");
eq("(1+2)*3", "9");
eq("18/3/2", "3");
eq("2^3^2", "512");
eq("-2^2", "-4");
eq("2^-3", "0.125");
eq("0.1+0.2", "0.3");
eq("1/3", "0.333333333333");
eq("999999999999+1", "1000000000000");
eq("1E3", "1000");
eq("2.5E-2", "0.025");

// Implicit multiplication
eq("2π", "6.28318530718");
eq("2(3+4)", "14");
eq("(1+2)(3+4)", "21");
eq("2sin(30)", "1");
eq("3!2", "12");

// Trig, logs, roots (degrees by default)
eq("sin(30)", "0.5");
eq("cos(60)", "0.5");
eq("tan(45)", "1");
eq("sin(0.523598775598)", "0.5", "RAD");
eq("cos(π)", "-1", "RAD");
eq("asin(0.5)", "30");
eq("acos(0.5)", "60");
eq("atan(1)", "45");
eq("ln(e)", "1");
eq("log(1000)", "3");
eq("√(9)", "3");
eq("√9", "3");
eq("sqrt(2)", "1.41421356237");
eq("abs(-4)", "4");

// Factorial
eq("5!", "120");
eq("0!", "1");
eq("170!", "7.257415615e306");
err("171!");
err("2.5!");
err("(-1)!");

// Percent, calculator convention
eq("50%", "0.5");
eq("200+10%", "220");
eq("200-10%", "180");
eq("200*10%", "20");
eq("200/10%", "2000");
eq("100+10%+10%", "121");

// Unary, parentheses, incomplete input
eq("-5+3", "-2");
eq("-(2+3)", "-5");
eq("5+", "5");
eq("(2+3", "5");
eq("2×(3+4)", "14");
eq("2÷4", "0.5");

// x³ / |x| keys append ^3 / abs( (parser-level checks)
eq("abs(-5)", "5");
eq("abs(3-7)", "4");
eq("2^3", "8");
eq("-2^3", "-8");

// Domain errors
err("1/0");
err("√(-1)");
err("ln(0)");
err("log(-5)");
err("asin(2)");
err("tan(90)");
err("");

// Special values
eq("0", "0");
eq("1-1", "0");
eq("10^308", "1e308");

if (failures.length) {
  console.error(`calculator tests: ${passed} passed, ${failures.length} failed`);
  for (const line of failures) console.error("  ✗ " + line);
  process.exit(1);
}
console.log(`calculator tests: ${passed} passed`);
