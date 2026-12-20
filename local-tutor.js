export const localTutor = {
  enabled: false,
  state: "off",
  progress: 0,
  subscribe: () => () => {},
  compose: async () => null,
  assess: async () => null,
  status: () => ({ enabled: false, state: "off" }),
};
