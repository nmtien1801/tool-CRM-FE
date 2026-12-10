import ApiManager from "./ApiManager";

const ApiDashboard = {
  getBusinessReport: (params) => ApiManager.get("/dashboard/business", params),
  getMarketingReport: ({ ecosystem, ...filters } = {}) =>
    ApiManager.get("/dashboard/marketing", {
      ...filters,
      ecosystem: ecosystem || undefined,
    }),
};

export default ApiDashboard;
