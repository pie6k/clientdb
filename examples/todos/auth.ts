// Local example only. The two loopback servers each play one seeded user.
// In an app this module comes from your auth provider.
export const auth = {
  api: {
    getSession({ headers }: { headers: Headers }) {
      const id = headers.get("x-example-viewer");
      return id === "alice" || id === "bob" ? { user: { id } } : null;
    },
  },
};
