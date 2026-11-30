export function evaluateScheme(scheme, profile) {
  const rules = scheme.rules || { requires: [] };
  const missing = (rules.requires || []).filter((field) => profile[field] === undefined || profile[field] === null || profile[field] === "");
  const stateAllowed = rules.states === "all" || !Array.isArray(rules.states) || rules.states.includes(profile.state);
  if (!stateAllowed && profile.state) return { status: "not_eligible", reasons: [`Available only in ${rules.states.join(", ")}`], missing: [] };
  if (missing.length) return { status: "needs_info", reasons: [rules.note].filter(Boolean), missing };
  return { status: "possible", reasons: [rules.note].filter(Boolean), missing: [] };
}
