import api from "./axios";
import { setApplicantDocumentToken } from "./tokenStorage.js";

export const signupHospital = async (data, config = {}) => {
  const response = await api.post("/hospitals/signup", data, config);
  setApplicantDocumentToken(
    response?.data?.documentUploadToken,
    response?.data?.hospital?._id,
  );
  return response;
};
