// V1 draft: tool-level authorization for a licensed producer.
// Reference only. Replace the example gateway ARN and target name with
// the deployed gateway's generated schema identifiers before validation.
// Assumes a JWT authorizer with trusted end-user claims issued for the
// gateway. Never substitute agent-supplied identity attributes.
//
// This first rule covers producers only; other roles in the access matrix
// require separate, reviewed permits. Unmatched requests are denied when
// the policy engine is in ENFORCE mode and no other permit applies.
//
// A tool permit is NOT a document permit. The downstream tool must bind
// the verified user identity to this request, resolve document metadata
// from a trusted source, and authorize the exact object before returning
// data. Caller-supplied classification or role fields are not authority.
// No caller-controlled data classification is used to grant access here.

permit(
    principal is AgentCore::OAuthUser,
    action == AgentCore::Action::"InsuranceTools___search_product_docs",
    resource == AgentCore::Gateway::"arn:aws:bedrock-agentcore:us-east-1:123456789012:gateway/insurance-gateway"
)
when {
    principal.hasTag("role") &&
    principal.getTag("role") == "LicensedProducer" &&
    principal.hasTag("licenseStatus") &&
    principal.getTag("licenseStatus") == "Active" &&
    principal.hasTag("businessUnit") &&
    principal.getTag("businessUnit") == "LifeInsurance"
};
