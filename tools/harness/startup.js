/* global stabilityAudit, runPlanStabilityAudit */
if (stabilityAudit) {
  window.__mwiPlanStabilityReady = runPlanStabilityAudit().then((report) => {
    document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
    document.body.dataset.planStabilityReady = "true";
    return report;
  });
}
