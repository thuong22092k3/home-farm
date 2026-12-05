import { apiClient } from "../apiClient";
import { ENDPOINTS } from "@/lib/constants/endpoints.constant";
import type { CustomerCredentials } from "./auth.req";
import type { CustomerSession } from "./auth.res";

export async function createCustomerSession(credentials: CustomerCredentials): Promise<CustomerSession> {
  const endpoint =
    credentials.name === undefined
      ? ENDPOINTS.AUTH.LOGIN
      : ENDPOINTS.AUTH.REGISTER;
  if (endpoint === ENDPOINTS.AUTH.REGISTER)
    return apiClient.post<CustomerSession>(endpoint, credentials);
  const response = await apiClient.post<{ data: CustomerSession }>(endpoint, { ...credentials, role: "CUSTOMER" });
  return response.data;
}
