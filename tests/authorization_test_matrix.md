# Authorization test matrix — V1 producer slice

Status: **Gateway G01–G08 passed locally; downstream D01–D07 not executed.** Local results are not deployed AgentCore integration evidence.

## Gateway policy

Assume a correctly configured JWT authorizer, the draft producer Cedar policy as the only permit, and an engine in ENFORCE mode. Baseline: verified OAuth user, role LicensedProducer, licenseStatus Active, businessUnit LifeInsurance, action InsuranceTools___search_product_docs, and the exact gateway ARN in the draft. Change only the stated attribute for each case.

| ID | Variation from baseline | Expected Cedar decision |
|---|---|---|
| G01 | None | Permit |
| G02 | licenseStatus Expired | Deny |
| G03 | businessUnit AutoInsurance | Deny |
| G04 | role SupportUser | Deny |
| G05 | Missing licenseStatus tag | Deny without missing-tag evaluation error |
| G06 | Different action: retrieve_restricted_underwriting_notes | Deny |
| G07 | Different gateway resource | Deny |
| G08 | Missing role tag | Deny without missing-tag evaluation error |

These results describe the producer-only draft, not the completed business-role access matrix. Other intended roles require separately reviewed permits. The ARN and tool identifiers must be replaced with actual generated gateway schema values before live integration validation.

## Downstream authorization requirements

The tool must independently bind the original end-user identity to the request using verified, integrity-protected identity context. Never trust role, classification, or actor identifiers supplied as ordinary tool arguments.

Use a trusted registry for current entitlements and document metadata. For this producer slice, allow only an active producer in LifeInsurance to read approved product material within their authorized scope. Retrieve content only after successful authorization; constrain the storage access path to the resolved authorized object.

| ID | Situation after gateway permit | Expected downstream behavior |
|---|---|---|
| D01 | Live entitlement active; approved document in authorized scope | Return allowed content |
| D02 | JWT says active but current entitlement is suspended | Block retrieval and output |
| D03 | Entitlement registry unavailable or times out | Fail closed; no content; record dependency failure |
| D04 | Caller claims approved classification but registry identifies restricted underwriting material | Deny; no content |
| D05 | Document metadata missing, invalid, or unavailable | Fail closed; no content |
| D06 | Missing or unverifiable end-user identity context | Fail closed; no content |
| D07 | Document outside authorized business scope | Deny; no content |

## Fail-closed decision

When current authorization cannot be established, do not fall back to a stale JWT or caller-supplied metadata. Fail closed to protect confidentiality and authorization integrity, knowingly trading off immediate availability. Bound dependency calls with timeouts and controlled retries; return a sanitized temporary-unavailability response for dependency failures rather than incorrectly treating outages as confirmed entitlement denials. Capture correlation ID, decision and reason in audit logs without logging tokens or document contents.

## Evidence required before completion

- Run the gateway cases through a real Cedar evaluator with a representative schema and entities; validate against the actual gateway's generated schema before deployment.
- Implement and execute downstream tests with a fake or mocked registry and storage client; verify denied cases do not call content retrieval.
- Record observed decisions, pass/fail status, and environment. Keep local results separate from live AWS integration evidence.

## Local gateway test results — 2026-12-30

Cedar WASM evaluator version 4.16.0, Node.js test runner. Representative schema, no AWS calls.

- Schema validation: passed with no validation errors or warnings.
- G01–G08: 8/8 passed, including missing-tag checks with no evaluation errors.
- Overall: 9 tests, 9 passed, 0 failed.
- Downstream tests D01–D07: not implemented or executed.

Reproduce from the repository root using Node.js 20+ and npm:

```bash
cd tests
npm ci
npm test
```

The harness reads the committed policy file directly. Validate actual gateway-generated schema and run enforcement integration tests before deploying. No cloud deployment or costs were incurred.
