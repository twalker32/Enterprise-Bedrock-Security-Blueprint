// Local Cedar evaluator tests. No AWS requests or credentials required.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const cedar = require('@cedar-policy/cedar-wasm/nodejs');

const policies = {
  staticPolicies: fs.readFileSync(
    path.join(__dirname, '../policies/cedar/agentcore_tool_access_policy.cedar'),
    'utf8'
  )
};

// Representative local schema, not an export of a deployed gateway.
const schema = `namespace AgentCore {
  entity OAuthUser tags String;
  entity Gateway;
  action "InsuranceTools___search_product_docs",
         "InsuranceTools___retrieve_restricted_underwriting_notes" appliesTo {
    principal: OAuthUser,
    resource: Gateway,
    context: {}
  };
}`;

const principal = { type: 'AgentCore::OAuthUser', id: 'producer-001' };
const action = { type: 'AgentCore::Action', id: 'InsuranceTools___search_product_docs' };
const resource = {
  type: 'AgentCore::Gateway',
  id: 'arn:aws:bedrock-agentcore:us-east-1:123456789012:gateway/insurance-gateway'
};
const baseline = { role: 'LicensedProducer', licenseStatus: 'Active', businessUnit: 'LifeInsurance' };

function authorize({ tags = baseline, requestedAction = action, requestedResource = resource } = {}) {
  return cedar.isAuthorized({
    principal,
    action: requestedAction,
    resource: requestedResource,
    context: {},
    policies,
    schema,
    validateRequest: true,
    entities: [
      { uid: principal, attrs: {}, parents: [], tags },
      { uid: requestedResource, attrs: {}, parents: [] }
    ]
  });
}

console.log('Cedar evaluator version:', cedar.getCedarVersion());
test('Policy validates against representative local schema', () => {
  const result = cedar.validate({ policies, schema });
  assert.equal(result.type, 'success', JSON.stringify(result));
  assert.deepEqual(result.validationErrors, []);
  assert.deepEqual(result.validationWarnings, []);
  assert.deepEqual(result.otherWarnings, []);
});

const { licenseStatus, ...withoutLicense } = baseline;
const { role, ...withoutRole } = baseline;

const cases = [
  ['G01 authorized producer', {}, 'allow'],
  ['G02 expired license', { tags: { ...baseline, licenseStatus: 'Expired' } }, 'deny'],
  ['G03 wrong business unit', { tags: { ...baseline, businessUnit: 'AutoInsurance' } }, 'deny'],
  ['G04 support role', { tags: { ...baseline, role: 'SupportUser' } }, 'deny'],
  ['G05 missing license claim', { tags: withoutLicense }, 'deny'],
  ['G06 wrong tool', { requestedAction: { ...action, id: 'InsuranceTools___retrieve_restricted_underwriting_notes' } }, 'deny'],
  ['G07 wrong gateway', { requestedResource: { ...resource, id: resource.id + '-other' } }, 'deny'],
  ['G08 missing role claim', { tags: withoutRole }, 'deny']
];

for (const [name, input, expected] of cases) {
  test(name, () => {
    const result = authorize(input);
    assert.equal(result.type, 'success', JSON.stringify(result));
    assert.equal(result.response.decision, expected);
    assert.deepEqual(result.response.diagnostics.errors, []);
  });
}
