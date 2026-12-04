import { StyleSheet } from "react-native";
import { fonts } from "../constants/tokens";

export const manualLocationStyles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
  },

  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    backgroundColor: "#FDFCF9",
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },

  loadingText: {
    marginTop: 12,
    color: "#4D4658",
    fontSize: 14,
  },

  step: {
    color: "#8B8494",
    fontSize: 13,
    marginBottom: 8,
    fontFamily: fonts.medium,
  },

  title: {
    fontSize: 24,
    fontFamily: fonts.displayBold,
    color: "#1B1525",
    marginBottom: 8,
  },

  subtitle: {
    fontSize: 14,
    color: "#4D4658",
    lineHeight: 20,
  },

  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 20,
    marginBottom: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#FDFCF9",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E6E1D8",
  },

  searchIcon: {
    marginRight: 8,
  },

  searchInput: {
    flex: 1,
    fontSize: 14,
    color: "#1B1525",
    padding: 0,
  },

  error: {
    color: "#B4232F",
    marginHorizontal: 20,
    marginBottom: 12,
    fontSize: 14,
    backgroundColor: "#F8E1DF",
    padding: 12,
    borderRadius: 8,
  },

  noResults: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 40,
  },

  noResultsText: {
    fontSize: 16,
    color: "#4D4658",
  },

  scrollView: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },

  card: {
    width: "48%",
    backgroundColor: "#FDFCF9",
    borderWidth: 1.5,
    borderColor: "#E6E1D8",
    borderRadius: 12,
    padding: 16,
    minHeight: 120,
  },

  cardSelected: {
    backgroundColor: "#1B1525",
    borderColor: "#1B1525",
  },

  societyName: {
    fontSize: 16,
    fontFamily: fonts.displaySemibold,
    color: "#1B1525",
    marginBottom: 6,
  },

  societyNameSelected: {
    color: "#FFFFFF",
  },

  societyAddress: {
    fontSize: 12,
    color: "#4D4658",
    lineHeight: 16,
    marginBottom: 6,
  },

  societyAddressSelected: {
    color: "#CFC7DC",
  },

  pincode: {
    fontSize: 11,
    color: "#8B8494",
    fontFamily: fonts.medium,
  },

  pincodeSelected: {
    color: "#8B8494",
  },

  footer: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: "#FDFCF9",
    borderTopWidth: 1,
    borderTopColor: "#EFEBE3",
  },

  locationButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: "#EFEBE3",
    borderWidth: 1.5,
    borderColor: "#E6E1D8",
  },

  locationButtonText: {
    color: "#1B1525",
    fontSize: 14,
    fontFamily: fonts.displaySemibold,
  },

  continueButton: {
    flex: 1,
    backgroundColor: "#1B1525",
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  continueButtonDisabled: {
    backgroundColor: "#E6E1D8",
  },

  buttonDisabled: {
    opacity: 0.5,
  },

  continueButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontFamily: fonts.displaySemibold,
  },

  continueButtonTextDisabled: {
    color: "#8B8494",
  },
});