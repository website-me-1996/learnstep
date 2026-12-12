export const tutorModels = {
  light: {
    name: "SmolLM2 · 135M",
    repository: "onnx-community/SmolLM2-135M-Instruct-ONNX",
    revision: "b8a5c0f183b78c55955a5364f610c36668b5e681",
    megabytes: 160
  },
  balanced: {
    name: "Qwen2.5 · 0.5B",
    repository: "onnx-community/Qwen2.5-0.5B-Instruct",
    revision: "22942cb7d7ba4cc81bb4673549ca4d4614469b5e",
    megabytes: 525
  }
};

// Browser memory is approximate and can be missing. Never start a download based on it.
export function recommendTutor(device, freeBytes) {
  if (device.connection?.saveData || !(device.deviceMemory >= 8) ||
      !(device.hardwareConcurrency >= 6) || freeBytes < 1_100_000_000) return "light";
  return "balanced";
}
