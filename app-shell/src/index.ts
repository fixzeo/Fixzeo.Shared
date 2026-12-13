// Code both apps use. Screens used by one app only live in that app (Fixzeo.UI/ui/src,
// Fixzeo.Provider.UI/ui/src).

// Layouts and navigation
export { AppRoot, AppStack, AuthStack, EntryRedirect, OnboardingStack, useAppRole, type BackendEnv } from './AppRoot';
export { TopBar } from './Components/TopBar';

// Sign-up and sign-in
export { WelcomeScreen } from './Screens/WelcomeScreen';
export { PhoneScreen } from './Screens/PhoneScreen';
export { OtpScreen } from './Screens/OtpScreen';
export { NameScreen } from './Screens/NameScreen';

// Booking pieces shown in both apps
export { BookingCard, BookingStatusChip, QuantityStepper, TradeIcon } from './Booking/BookingComponents';
export {
  BOOKABLE_TRADES,
  BookingDraftProvider,
  isBookableTrade,
  useBookingDraft,
  type BookableTrade,
} from './Booking/BookingDraft';
export {
  formatRelativeDay,
  formatSlotTime,
  getDaysFromToday,
  getLocalizedText,
  translateHomeLabel,
} from './Booking/BookingFormatters';
export { ChoiceChip } from './Components/ChoiceChip';
export { JobTicket, TicketStatus } from './Components/JobTicket';
export { SosButton } from './Components/SosButton';

// Errors and location
export { getAuthErrorMessageKey, getBookingErrorMessageKey } from './Errors/ErrorMessageKeys';
export { describePlace, readDeviceLocation, useShareLocation, type PlaceGuess } from './Location/DeviceLocation';
