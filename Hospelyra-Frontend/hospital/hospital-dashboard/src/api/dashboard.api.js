import { employeeApi, platformApi } from "./axios";

export const getHospitalDashboard = (authContext, config = {}) => {
  if (authContext === "platform") {
    return platformApi.get("/dashboard/hospital", config);
  }
  if (authContext === "employee") {
    return employeeApi.get("/dashboard/hospital", config);
  }
  throw new TypeError('authContext must be "platform" or "employee"');
};
