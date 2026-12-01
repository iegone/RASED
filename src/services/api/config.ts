const rawApiUrl = process.env.EXPO_PUBLIC_API_URL;
const rawChatUrl = process.env.EXPO_PUBLIC_CHAT_URL;

function trimTrailingSlash(value: string) { return value.replace(/\/+$/, ''); }

export const apiConfig = {
  baseUrl: rawApiUrl ? trimTrailingSlash(rawApiUrl) : '',
  chatUrl: rawChatUrl ? trimTrailingSlash(rawChatUrl) : '',
  useMocks: process.env.EXPO_PUBLIC_USE_MOCKS !== 'false',
  timeoutMs: Number(process.env.EXPO_PUBLIC_REQUEST_TIMEOUT_MS ?? 15000),
} as const;

export function assertServerConfigured() {
  if (!apiConfig.baseUrl) throw new ApiConfigurationError('EXPO_PUBLIC_API_URL is not configured.');
}

export class ApiConfigurationError extends Error {}
