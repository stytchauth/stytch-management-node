import { ManagementClient } from "../client";
import { ClientError } from "./errors";
import { validatePath } from "./paths";

const fetchMock = jest.fn();

global.fetch = fetchMock;

beforeEach(() => {
  jest.resetAllMocks();
  fetchMock.mockResolvedValue({
    status: 200,
    json: async () => ({}),
  });
});

const rejected = [
  "../x",
  "..",
  ".",
  "a/../b",
  "a/./b",
  "%2e%2e/x",
  "%2E%2E",
  ".%2e",
  "%2e",
  "a%2Fb",
  "a%5Cb",
  "a%3Fb",
  "a%23b",
  "a?b=1",
  "a#b",
  "a\\b",
  "%252e%252e/x",
  "%25252e%25252e/x",
  "%25%32%65%25%32%65/x",
  "a%252Fb",
  "%2525252525252e",
];

const allowed = [
  "project-test-123",
  "a.b",
  "...",
  "a%20b",
  "a%2Bb",
  "a%40b",
  "100%25",
  "100%",
];

describe("validatePath", () => {
  test.each(rejected)("rejects malformed path segment %p", (segment) => {
    expect(() =>
      validatePath(`/pwa/v3/projects/${segment}/environments`)
    ).toThrow(ClientError);
  });

  test.each(allowed)("allows path segment %p", (segment) => {
    expect(() =>
      validatePath(`/pwa/v3/projects/${segment}/environments`)
    ).not.toThrow();
  });
});

describe("generated endpoints", () => {
  const client = new ManagementClient({
    workspace_key_id: "workspace-key-test",
    workspace_key_secret: "secret",
  });

  test.each(["..", ".", "a/b", "%2e%2e"])(
    "reject path parameter %p without sending",
    async (value) => {
      await expect(
        client.secrets.get({
          project_slug: "project-test",
          environment_slug: "test",
          secret_id: value,
        })
      ).rejects.toThrow(ClientError);
      await expect(
        client.secrets.delete({
          project_slug: value,
          environment_slug: "test",
          secret_id: "secret-test",
        })
      ).rejects.toThrow(ClientError);
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );

  test("percent-encode path parameters", async () => {
    await client.secrets.get({
      project_slug: "project-test",
      environment_slug: "test",
      secret_id: "secret a\"b'c<d>e&f%g",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(new URL(fetchMock.mock.calls[0][0]).pathname).toBe(
      "/pwa/v3/projects/project-test/environments/test/secrets/secret%20a%22b'c%3Cd%3Ee%26f%25g"
    );
  });
});
