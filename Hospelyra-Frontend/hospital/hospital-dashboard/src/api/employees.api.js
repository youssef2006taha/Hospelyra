import { platformApi as api } from "./axios";

export const createEmployee = (data, config = {}) =>
  api.post("/employees", data, config);

export const listEmployees = (config = {}) =>
  api.get("/employees", config);

export const getEmployee = (employeeId, config = {}) =>
  api.get(`/employees/${employeeId}`, config);

export const updateEmployee = (employeeId, data, config = {}) =>
  api.patch(`/employees/${employeeId}`, data, config);

export const setEmployeeStatus = (employeeId, isActive, config = {}) =>
  api.patch(`/employees/${employeeId}/status`, { isActive }, config);
