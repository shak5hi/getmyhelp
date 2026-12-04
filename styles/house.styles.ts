import { fonts } from "../constants/tokens";

export const houseStyles = {
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: "#FFFFFF",
  },

  step: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 8,
  },

  title: {
    fontSize: 28,
    fontFamily: "Newsreader-SemiBold",
    color: "#2E3A46",
    marginBottom: 6,
  },

  subtitle: {
    fontSize: 14,
    color: "#6c717aff",
    marginBottom: 20,
  },

  input: {
    height: 52,
    borderRadius: 10,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "#a2a2a2ff",
    fontSize: 16,
    marginBottom: 8,
  },

  inputError: {
    borderColor: "#EF4444",
  },

  errorText: {
    color: "#EF4444",
    fontSize: 13,
    marginBottom: 8,
  },

  button: {
    marginTop: "auto",
    height: 52,
    borderRadius: 12,
    backgroundColor: "#2E3A46",
    justifyContent: "center",
    alignItems: "center",
  },

  buttonDisabled: {
    backgroundColor: "#E5E7EB",
  },

  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: fonts.displaySemibold,
  },

  buttonTextDisabled: {
    color: "#9CA3AF",
  },
};
