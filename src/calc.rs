//! Offline scientific calculator engine for the native desktop build.
//!
//! The web app has the same engine in `web/calc.js`. Both are real parsers
//! (tokenizer → recursive descent → AST evaluator), never `eval`, so operator
//! precedence, unary minus, factorial, percentages and domain errors behave
//! like a physical scientific calculator and stay fully deterministic offline.

use std::f64::consts::{E, PI};

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum AngleMode {
    Deg,
    Rad,
}

impl AngleMode {
    pub fn label(self) -> &'static str {
        match self {
            AngleMode::Deg => "DEG",
            AngleMode::Rad => "RAD",
        }
    }
}

#[derive(Clone, Debug)]
enum Token {
    Num(f64),
    Ident(String),
    Op(char),
    LParen,
    RParen,
    Fact,
    Percent,
}

fn normalize(input: &str) -> String {
    input
        .chars()
        .map(|c| match c {
            '×' => '*',
            '÷' => '/',
            '−' | '–' | '—' => '-',
            _ => c,
        })
        .collect()
}

fn is_constant(name: &str) -> bool {
    matches!(name, "pi" | "e")
}

fn is_function(name: &str) -> bool {
    matches!(
        name,
        "sin"
            | "cos"
            | "tan"
            | "asin"
            | "acos"
            | "atan"
            | "sinh"
            | "cosh"
            | "tanh"
            | "asinh"
            | "acosh"
            | "atanh"
            | "ln"
            | "log"
            | "log10"
            | "log2"
            | "sqrt"
            | "cbrt"
            | "abs"
            | "exp"
            | "floor"
            | "ceil"
            | "round"
            | "sign"
    )
}

fn tokenize(input: &str) -> Result<Vec<Token>, String> {
    let src: Vec<char> = normalize(input).chars().collect();
    let mut tokens = Vec::new();
    let mut i = 0;

    while i < src.len() {
        let ch = src[i];
        if ch.is_whitespace() || ch == ',' {
            i += 1;
            continue;
        }

        // Number, with an optional uppercase exponent: 1.5E3, 2E-4.
        if ch.is_ascii_digit() || (ch == '.' && i + 1 < src.len() && src[i + 1].is_ascii_digit()) {
            let start = i;
            while i < src.len() && src[i].is_ascii_digit() {
                i += 1;
            }
            if i < src.len() && src[i] == '.' {
                i += 1;
                while i < src.len() && src[i].is_ascii_digit() {
                    i += 1;
                }
            }
            if i < src.len() && src[i] == 'E' {
                let mut j = i + 1;
                if j < src.len() && (src[j] == '+' || src[j] == '-') {
                    j += 1;
                }
                if j < src.len() && src[j].is_ascii_digit() {
                    i = j;
                    while i < src.len() && src[i].is_ascii_digit() {
                        i += 1;
                    }
                }
            }
            let raw: String = src[start..i].iter().collect();
            let value: f64 = raw
                .parse()
                .map_err(|_| "সংখ্যাটা বোঝা যাচ্ছে না".to_string())?;
            tokens.push(Token::Num(value));
            continue;
        }

        if ch == 'π' {
            tokens.push(Token::Ident("pi".to_owned()));
            i += 1;
            continue;
        }
        if ch == '√' {
            tokens.push(Token::Ident("sqrt".to_owned()));
            i += 1;
            continue;
        }
        if ch.is_alphabetic() {
            let start = i;
            while i < src.len() && src[i].is_alphabetic() {
                i += 1;
            }
            let name: String = src[start..i].iter().collect::<String>().to_lowercase();
            tokens.push(Token::Ident(name));
            continue;
        }

        match ch {
            '+' | '-' | '*' | '/' | '^' => tokens.push(Token::Op(ch)),
            '(' => tokens.push(Token::LParen),
            ')' => tokens.push(Token::RParen),
            '!' => tokens.push(Token::Fact),
            '%' => tokens.push(Token::Percent),
            _ => return Err(format!("অচেনা চিহ্ন: {ch}")),
        }
        i += 1;
    }

    // Implicit multiplication: 2π, 2(3+4), (2)(3), 2sin(30), 3!2.
    let mut out: Vec<Token> = Vec::new();
    for token in tokens {
        if let Some(prev) = out.last() {
            let starts = match &token {
                Token::Num(_) | Token::LParen => true,
                Token::Ident(name) => is_constant(name) || is_function(name),
                _ => false,
            };
            let ends = match prev {
                Token::Num(_) | Token::RParen | Token::Fact | Token::Percent => true,
                Token::Ident(name) => is_constant(name),
                _ => false,
            };
            if starts && ends {
                out.push(Token::Op('*'));
            }
        }
        out.push(token);
    }
    Ok(out)
}

#[derive(Clone, Debug)]
enum Node {
    Num(f64),
    Const(f64),
    Unary(char, Box<Node>),
    Bin(char, Box<Node>, Box<Node>),
    Call(String, Box<Node>),
    Fact(Box<Node>),
    Percent(Box<Node>),
}

struct Parser {
    tokens: Vec<Token>,
    at: usize,
}

impl Parser {
    fn new(tokens: Vec<Token>) -> Self {
        Self { tokens, at: 0 }
    }

    fn peek(&self) -> Option<&Token> {
        self.tokens.get(self.at)
    }

    fn next(&mut self) -> Option<Token> {
        let token = self.tokens.get(self.at).cloned();
        if token.is_some() {
            self.at += 1;
        }
        token
    }

    fn expect(&mut self, want: &Token, message: &str) -> Result<(), String> {
        match self.next() {
            Some(token) if std::mem::discriminant(&token) == std::mem::discriminant(want) => Ok(()),
            _ => Err(message.to_owned()),
        }
    }

    fn expression(&mut self) -> Result<Node, String> {
        self.add_sub()
    }

    fn add_sub(&mut self) -> Result<Node, String> {
        let mut node = self.mul_div()?;
        loop {
            let op = match self.peek() {
                Some(Token::Op(op @ ('+' | '-'))) => *op,
                _ => break,
            };
            self.at += 1;
            let right = self.mul_div()?;
            node = Node::Bin(op, Box::new(node), Box::new(right));
        }
        Ok(node)
    }

    fn mul_div(&mut self) -> Result<Node, String> {
        let mut node = self.unary()?;
        loop {
            let op = match self.peek() {
                Some(Token::Op(op @ ('*' | '/'))) => *op,
                _ => break,
            };
            self.at += 1;
            let right = self.unary()?;
            node = Node::Bin(op, Box::new(node), Box::new(right));
        }
        Ok(node)
    }

    fn unary(&mut self) -> Result<Node, String> {
        if let Some(Token::Op(op @ ('+' | '-'))) = self.peek() {
            let op = *op;
            self.at += 1;
            return Ok(Node::Unary(op, Box::new(self.unary()?)));
        }
        self.power()
    }

    fn power(&mut self) -> Result<Node, String> {
        let base = self.postfix()?;
        if let Some(Token::Op('^')) = self.peek() {
            self.at += 1;
            let right = self.unary()?;
            return Ok(Node::Bin('^', Box::new(base), Box::new(right)));
        }
        Ok(base)
    }

    fn postfix(&mut self) -> Result<Node, String> {
        let mut node = self.primary()?;
        loop {
            match self.peek() {
                Some(Token::Fact) => {
                    self.at += 1;
                    node = Node::Fact(Box::new(node));
                }
                Some(Token::Percent) => {
                    self.at += 1;
                    node = Node::Percent(Box::new(node));
                }
                _ => break,
            }
        }
        Ok(node)
    }

    fn primary(&mut self) -> Result<Node, String> {
        match self.next() {
            Some(Token::Num(value)) => Ok(Node::Num(value)),
            Some(Token::LParen) => {
                let node = self.expression()?;
                self.expect(&Token::RParen, "বন্ধনী বন্ধ করা হয়নি")?;
                Ok(node)
            }
            Some(Token::Ident(name)) => {
                if name == "pi" {
                    return Ok(Node::Const(PI));
                }
                if name == "e" {
                    return Ok(Node::Const(E));
                }
                if !is_function(&name) {
                    return Err(format!("অজানা ফাংশন: {name}"));
                }
                if matches!(self.peek(), Some(Token::LParen)) {
                    self.at += 1;
                    let arg = self.expression()?;
                    self.expect(&Token::RParen, "বন্ধনী বন্ধ করা হয়নি")?;
                    Ok(Node::Call(name, Box::new(arg)))
                } else {
                    Ok(Node::Call(name, Box::new(self.unary()?)))
                }
            }
            _ => Err("সমীকরণ ঠিক নেই".to_owned()),
        }
    }
}

fn factorial(value: f64) -> Result<f64, String> {
    if value < 0.0 || value.fract() != 0.0 {
        return Err("n! শুধু ০ বা ধনাত্মক পূর্ণসংখ্যায় চলে".to_owned());
    }
    if value > 170.0 {
        return Err("সংখ্যাটা n! এর জন্য অনেক বড়".to_owned());
    }
    let mut result = 1.0;
    let mut i = 2.0;
    while i <= value {
        result *= i;
        i += 1.0;
    }
    Ok(result)
}

fn eval(node: &Node, mode: AngleMode) -> Result<f64, String> {
    match node {
        Node::Num(value) => Ok(*value),
        Node::Const(value) => Ok(*value),
        Node::Unary(op, arg) => {
            let value = eval(arg, mode)?;
            Ok(if *op == '-' { -value } else { value })
        }
        Node::Percent(arg) => Ok(eval(arg, mode)? / 100.0),
        Node::Fact(arg) => factorial(eval(arg, mode)?),
        Node::Bin(op, left, right) => {
            let left = eval(left, mode)?;
            match op {
                '+' | '-' => {
                    let delta = if let Node::Percent(arg) = right.as_ref() {
                        left * (eval(arg, mode)? / 100.0)
                    } else {
                        eval(right, mode)?
                    };
                    Ok(if *op == '+' { left + delta } else { left - delta })
                }
                '*' | '/' => {
                    let right = if let Node::Percent(arg) = right.as_ref() {
                        eval(arg, mode)? / 100.0
                    } else {
                        eval(right, mode)?
                    };
                    if *op == '/' {
                        if right == 0.0 {
                            return Err("শূন্য দিয়ে ভাগ করা যায় না".to_owned());
                        }
                        Ok(left / right)
                    } else {
                        Ok(left * right)
                    }
                }
                '^' => {
                    let right = eval(right, mode)?;
                    let result = left.powf(right);
                    if result.is_nan() {
                        Err("এই ঘাতের মান বাস্তব সংখ্যায় নেই".to_owned())
                    } else {
                        Ok(result)
                    }
                }
                _ => Err("অজানা অপারেটর".to_owned()),
            }
        }
        Node::Call(name, arg) => {
            let mut value = eval(arg, mode)?;
            match name.as_str() {
                "sin" | "cos" | "tan" => {
                    if mode == AngleMode::Deg {
                        if name == "tan" {
                            let normalized = ((value % 180.0) + 180.0) % 180.0;
                            if (normalized - 90.0).abs() < 1e-12 {
                                return Err("tan 90° অসংজ্ঞায়িত".to_owned());
                            }
                        }
                        value = value.to_radians();
                    }
                    Ok(match name.as_str() {
                        "sin" => value.sin(),
                        "cos" => value.cos(),
                        _ => value.tan(),
                    })
                }
                "asin" | "acos" | "atan" => {
                    if matches!(name.as_str(), "asin" | "acos") && !(-1.0..=1.0).contains(&value) {
                        return Err(format!("{name} এর ইনপুট −1 থেকে 1 এর মধ্যে হতে হবে"));
                    }
                    let result = match name.as_str() {
                        "asin" => value.asin(),
                        "acos" => value.acos(),
                        _ => value.atan(),
                    };
                    Ok(if mode == AngleMode::Deg {
                        result.to_degrees()
                    } else {
                        result
                    })
                }
                "sinh" => Ok(value.sinh()),
                "cosh" => Ok(value.cosh()),
                "tanh" => Ok(value.tanh()),
                "asinh" => Ok(value.asinh()),
                "acosh" => {
                    if value < 1.0 {
                        Err("acosh এর ইনপুট ১ বা তার বেশি হতে হবে".to_owned())
                    } else {
                        Ok(value.acosh())
                    }
                }
                "atanh" => {
                    if value <= -1.0 || value >= 1.0 {
                        Err("atanh এর ইনপুট −1 ও 1 এর মধ্যে হতে হবে".to_owned())
                    } else {
                        Ok(value.atanh())
                    }
                }
                "ln" => {
                    if value <= 0.0 {
                        Err("ln এর ইনপুট ০ এর চেয়ে বড় হতে হবে".to_owned())
                    } else {
                        Ok(value.ln())
                    }
                }
                "log" | "log10" => {
                    if value <= 0.0 {
                        Err("log এর ইনপুট ০ এর চেয়ে বড় হতে হবে".to_owned())
                    } else {
                        Ok(value.log10())
                    }
                }
                "log2" => {
                    if value <= 0.0 {
                        Err("log2 এর ইনপুট ০ এর চেয়ে বড় হতে হবে".to_owned())
                    } else {
                        Ok(value.log2())
                    }
                }
                "sqrt" => {
                    if value < 0.0 {
                        Err("ঋণাত্মক সংখ্যার বর্গমূল নেই".to_owned())
                    } else {
                        Ok(value.sqrt())
                    }
                }
                "cbrt" => Ok(value.cbrt()),
                "abs" => Ok(value.abs()),
                "exp" => Ok(value.exp()),
                "floor" => Ok(value.floor()),
                "ceil" => Ok(value.ceil()),
                "round" => Ok(value.round()),
                "sign" => Ok(if value == 0.0 { 0.0 } else { value.signum() }),
                _ => Err(format!("অজানা ফাংশন: {name}")),
            }
        }
    }
}

fn prepared(source: &str) -> Result<String, String> {
    let trimmed = source.trim();
    if trimmed.is_empty() {
        return Err("আগে কিছু লেখো".to_owned());
    }
    let mut text = trimmed.to_owned();
    let open = text.matches('(').count();
    let close = text.matches(')').count();
    if open > close {
        text.push_str(&")".repeat(open - close));
    }
    let text = text
        .trim_end_matches(|c| matches!(c, '+' | '-' | '*' | '/' | '^'))
        .to_owned();
    if text.is_empty() {
        Err("আগে কিছু লেখো".to_owned())
    } else {
        Ok(text)
    }
}

/// Evaluate an expression and return the numeric value.
pub fn evaluate(source: &str, mode: AngleMode) -> Result<f64, String> {
    let text = prepared(source)?;
    let tokens = tokenize(&text)?;
    let mut parser = Parser::new(tokens);
    let node = parser.expression()?;
    if parser.at != parser.tokens.len() {
        return Err("অতিরিক্ত চিহ্ন".to_owned());
    }
    eval(&node, mode)
}

/// Evaluate an expression and return it formatted for display.
pub fn calculate(source: &str, mode: AngleMode) -> Result<String, String> {
    Ok(format_number(evaluate(source, mode)?))
}

pub fn format_number(value: f64) -> String {
    if !value.is_finite() {
        return "∞".to_owned();
    }
    if value == 0.0 {
        return "0".to_owned();
    }
    if value.fract() == 0.0 && value.abs() < 1e15 {
        return format!("{value:.0}");
    }

    let abs = value.abs();
    if abs >= 1e12 || abs < 1e-7 {
        return trim_exponential(format!("{value:.9e}"));
    }

    let mut text = format!("{value:.12}");
    while text.ends_with('0') {
        text.pop();
    }
    if text.ends_with('.') {
        text.pop();
    }
    if text == "-0" {
        "0".to_owned()
    } else {
        text
    }
}

fn trim_exponential(text: String) -> String {
    let (mantissa, exponent) = match text.split_once('e') {
        Some(parts) => parts,
        None => return text,
    };
    let mut mantissa = mantissa.to_owned();
    if mantissa.contains('.') {
        while mantissa.ends_with('0') {
            mantissa.pop();
        }
        if mantissa.ends_with('.') {
            mantissa.pop();
        }
    }
    let exponent: i32 = exponent.parse().unwrap_or(0);
    format!("{mantissa}e{exponent}")
}

#[cfg(test)]
mod tests {
    use super::{calculate, evaluate, format_number, AngleMode};

    fn c(expression: &str) -> String {
        calculate(expression, AngleMode::Deg).expect(expression)
    }

    #[test]
    fn arithmetic_and_precedence() {
        assert_eq!(c("1+2*3"), "7");
        assert_eq!(c("(1+2)*3"), "9");
        assert_eq!(c("2^3^2"), "512");
        assert_eq!(c("-2^2"), "-4");
        assert_eq!(c("2^-3"), "0.125");
        assert_eq!(c("0.1+0.2"), "0.3");
        assert_eq!(c("1/3"), "0.333333333333");
        assert_eq!(c("1E3"), "1000");
        assert_eq!(c("2.5E-2"), "0.025");
    }

    #[test]
    fn implicit_multiplication() {
        assert_eq!(c("2(3+4)"), "14");
        assert_eq!(c("(1+2)(3+4)"), "21");
        assert_eq!(c("2π"), format_number(std::f64::consts::TAU));
    }

    #[test]
    fn trigonometry_and_logs() {
        assert_eq!(c("sin(30)"), "0.5");
        assert_eq!(c("cos(60)"), "0.5");
        assert_eq!(c("tan(45)"), "1");
        assert_eq!(c("asin(0.5)"), "30");
        assert_eq!(c("ln(e)"), "1");
        assert_eq!(c("log(1000)"), "3");
        assert_eq!(c("√(9)"), "3");
        assert_eq!(
            calculate("cos(π)", AngleMode::Rad).unwrap(),
            "-1".to_owned()
        );
    }

    #[test]
    fn factorial_and_percent() {
        assert_eq!(c("5!"), "120");
        assert_eq!(c("0!"), "1");
        assert_eq!(c("50%"), "0.5");
        assert_eq!(c("200+10%"), "220");
        assert_eq!(c("200-10%"), "180");
        assert_eq!(c("200*10%"), "20");
        assert!(calculate("171!", AngleMode::Deg).is_err());
        assert!(calculate("2.5!", AngleMode::Deg).is_err());
    }

    #[test]
    fn domains_and_incomplete_input() {
        assert!(calculate("1/0", AngleMode::Deg).is_err());
        assert!(calculate("√(-1)", AngleMode::Deg).is_err());
        assert!(calculate("ln(0)", AngleMode::Deg).is_err());
        assert!(calculate("asin(2)", AngleMode::Deg).is_err());
        assert!(calculate("tan(90)", AngleMode::Deg).is_err());
        assert!(calculate("", AngleMode::Deg).is_err());
        assert_eq!(c("5+"), "5");
        assert_eq!(c("(2+3"), "5");
    }

    #[test]
    fn evaluator_returns_numbers() {
        assert!((evaluate("2+3", AngleMode::Deg).unwrap() - 5.0).abs() < 1e-12);
        assert!((evaluate("2π", AngleMode::Rad).unwrap() - std::f64::consts::TAU).abs() < 1e-12);
    }
}
