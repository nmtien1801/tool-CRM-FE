import ApiManager from "./ApiManager";

const ApiDebt = {
  getDebts: (params) => ApiManager.get("/debts", params),
  createDebt: (data) => ApiManager.post("/debts", data),
  updateDebt: (id, data) => ApiManager.put(`/debts/${id}`, data),
  deleteDebt: (id) => ApiManager.delete(`/debts/${id}`),
};

export default ApiDebt;
