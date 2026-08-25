import { authRequest } from "./authApi";

export const getMonthlyRecommendation = () => authRequest("/recommendation");

export const updateMonthlyRecommendation = (recommendation) => authRequest("/recommendation", {
  method: "POST",
  body: JSON.stringify(recommendation)
});
