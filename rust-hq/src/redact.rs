//! Best-effort filtering for plain text. Never rely on it to make sensitive logs safe.
//! 1. every value in `known` (secrets this process read for the turn) -> "[key]"
//! 2. an Authorization / Proxy-Authorization header's Bearer or Basic value
//! 3. NAME=value or NAME: value where NAME holds KEY, TOKEN, SECRET, PASSWORD, PASSWD or CREDENTIAL
//!    (a value that is only a number, true, false or null is a count or a switch, not a secret, and stays)
//! 4. URLs keep scheme, host and path: user info, query and fragment are dropped
//! 5. the shapes of known key formats (sk-, gh?_, AIza, xox?-)
//! 6. a run of 32 or more key characters within 40 characters after the word key, token or secret
//!
//! Ordinary git hashes (40 hex characters with no such word before them) are left as they are.

use std::sync::LazyLock;

use regex::{Captures, Regex};

/// What a redacted secret is written as.
pub const REDACTED: &str = "[redacted]";

fn rx(pattern: &str) -> Regex {
    Regex::new(pattern).expect("redact pattern")
}

static AUTH: LazyLock<Regex> = LazyLock::new(|| {
    rx(r"(?i)\b(authorization|proxy-authorization)\s*[:=]\s*(bearer|basic)\s+[^\s'\x22]+")
});
static NAMED: LazyLock<Regex> = LazyLock::new(|| {
    rx(
        r#"(?i)\b([A-Z0-9_.-]*(?:KEY|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL)[A-Z0-9_]*)("?)(\s*[=:]\s*)("[^"]*"|'[^']*'|\[(?:redacted|key)\]|[^\s,;}\]]+)"#,
    )
});
static URL: LazyLock<Regex> = LazyLock::new(|| {
    rx(r"\b([A-Za-z][A-Za-z0-9+.-]*://)(?:[^/\s@]+@)?([^/\s?#]+)([^\s?#]*)(?:\?[^\s#]*)?(?:#\S*)?")
});
static SHAPES: LazyLock<Regex> = LazyLock::new(|| {
    rx(
        r"\b(?:sk-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|AIza[0-9A-Za-z_-]{30,}|xox[baprs]-[A-Za-z0-9-]{10,})",
    )
});
static NEAR: LazyLock<Regex> =
    LazyLock::new(|| rx(r"(?i)\b(key|token|secret)\b([^\n]{0,40}?)\b([A-Za-z0-9_-]{32,})\b"));

/// A value of rule 3 that is not a secret: a count, a switch, nothing, or one already redacted.
fn plain_value(v: &str) -> bool {
    let v = v.trim_matches(|c| c == '"' || c == '\'');
    v.is_empty()
        || v.chars().all(|c| c.is_ascii_digit() || c == '.')
        || ["true", "false", "null", "none"].contains(&v.to_ascii_lowercase().as_str())
        || v == REDACTED
        || v == "[key]"
}

/// The text with every secret it shows replaced (rules above). `known` values shorter than 4 characters hide nothing:
/// they would only blank ordinary words.
pub fn redact(s: &str, known: &[&str]) -> String {
    let mut out = s.to_string();
    for k in known.iter().filter(|k| k.len() >= 4) {
        out = out.replace(*k, "[key]");
    }
    out = AUTH
        .replace_all(&out, |c: &Captures| {
            format!("{}: {} {REDACTED}", &c[1], &c[2])
        })
        .into_owned();
    out = NAMED
        .replace_all(&out, |c: &Captures| {
            if plain_value(&c[4]) {
                c[0].to_string()
            } else {
                format!("{}{}{}{REDACTED}", &c[1], &c[2], &c[3])
            }
        })
        .into_owned();
    out = URL.replace_all(&out, "$1$2$3").into_owned();
    out = SHAPES.replace_all(&out, REDACTED).into_owned();
    NEAR.replace_all(&out, |c: &Captures| format!("{}{}{REDACTED}", &c[1], &c[2]))
        .into_owned()
}

/// redact() over every line of a list.
pub fn redact_all(lines: &[String], known: &[&str]) -> Vec<String> {
    lines.iter().map(|l| redact(l, known)).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    const SK: &str = "sk-ant-api03-PLANTEDplantedPLANTED0123456789";

    #[test]
    fn store_boundary_redaction() {
        // a planted key, a curl with a bearer token, a URL with user info, a query token and a fragment
        let line = format!(
            "ANTHROPIC_API_KEY={SK} curl -H \"Authorization: Bearer abc.DEF-123_xyz\" https://user:pw@host.example/p/q?token=QTOKEN123#frag"
        );
        let got = redact(&line, &[]);
        for secret in [SK, "abc.DEF-123_xyz", "user:pw", "QTOKEN123", "#frag"] {
            assert!(!got.contains(secret), "{secret} left in {got}");
        }
        assert!(
            got.contains("ANTHROPIC_API_KEY=[redacted]")
                && got.contains("Authorization: Bearer [redacted]"),
            "{got}"
        );
        assert!(
            got.contains("https://host.example/p/q"),
            "the URL keeps scheme, host and path: {got}"
        );

        // rule 1: a secret this process read is hidden wherever it appears, even without a name before it
        assert_eq!(
            redact(
                "said fedcba-9876-key-value plainly",
                &["fedcba-9876-key-value"]
            ),
            "said [key] plainly"
        );
        assert_eq!(
            redact("a b c", &["a"]),
            "a b c",
            "a known value of under 4 characters hides nothing"
        );

        // rule 3 in its shapes: env, JSON, YAML, quoted; counts and switches are not secrets
        assert_eq!(
            redact("OPENAI_API_KEY='sk x'", &[]),
            "OPENAI_API_KEY=[redacted]"
        );
        assert_eq!(
            redact(r#"{"api_key": "abcd1234efgh"}"#, &[]),
            r#"{"api_key": [redacted]}"#
        );
        assert_eq!(
            redact("client_secret: hunter2", &[]),
            "client_secret: [redacted]"
        );
        assert_eq!(
            redact("PASSWORD=pa55word;next", &[]),
            "PASSWORD=[redacted];next"
        );
        assert_eq!(
            redact(r#"{"input_tokens": 120, "output_tokens": 7}"#, &[]),
            r#"{"input_tokens": 120, "output_tokens": 7}"#
        );
        assert_eq!(
            redact("cache_tokens=0 use_key=true token=null", &[]),
            "cache_tokens=0 use_key=true token=null"
        );

        // rule 5: known key shapes with no name before them
        let gh = format!("push with ghp_{} now", "A1".repeat(18));
        assert_eq!(redact(&gh, &[]), "push with [redacted] now");
        assert_eq!(
            redact(&format!("key AIza{}", "x".repeat(35)), &[]),
            "key [redacted]"
        );
        assert_eq!(redact("slack xoxb-1234567890-abc", &[]), "slack [redacted]");
        assert_eq!(
            redact(&format!("bare {SK} here"), &[]),
            "bare [redacted] here"
        );

        // rule 6: a long run of key characters right after the word token or secret
        let near = format!("the token for it is {}", "Zq9".repeat(12));
        assert_eq!(redact(&near, &[]), "the token for it is [redacted]");

        // what must stay: git hashes, ordinary prose, numbers, plain URLs, error lines the classifier reads
        let hash = "commit 3f786850e387550fdab836ed7e6dc881de23001b merged";
        assert_eq!(redact(hash, &[]), hash);
        for plain in [
            "Error: invalid api key",
            "HTTP 429 rate limit, retrying",
            "see https://example.com/docs/page for more",
            "prompt is too long: 210000 tokens > 200000 maximum",
            "error: failed to run prompt: provider.error: overloaded",
        ] {
            assert_eq!(redact(plain, &[]), plain);
        }
        assert_eq!(
            redact_all(&["TOKEN=abc12345".into(), "ok".into()], &[]),
            vec!["TOKEN=[redacted]".to_string(), "ok".into()]
        );
        // redaction is stable: a redacted text redacted again is the same text
        assert_eq!(redact(&got, &[]), got);
    }
}
