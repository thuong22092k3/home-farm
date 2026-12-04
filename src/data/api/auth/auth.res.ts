export type CustomerSession = {
  accessToken: string;
  refreshToken: string;
  user: { id: string; name: string; role: string };
};
