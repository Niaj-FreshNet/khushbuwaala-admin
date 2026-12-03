// Errors stay a little longer than other pop-ups (5 s instead of 2.5 s): they usually say what to
// do next and must be readable. Imported once by the Providers.
import { toast } from "sonner";

const showError = toast.error;
toast.error = ((message, options) => showError(message, { duration: 5000, ...options })) as typeof toast.error;
