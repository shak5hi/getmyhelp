import { account } from "./account";
import { ai } from "./ai";
import { billing } from "./billing";
import { common } from "./common";
import { helpers } from "./helpers";
import { home } from "./home";
import { invoices } from "./invoices";
import { attendance, notifs, support } from "./pages";
import { payment } from "./payment";
import { plans } from "./plans";
import { signin } from "./signin";

/** Every screen's strings, keyed "<namespace>.<key>". Add a namespace here. */
const namespaces = {
  account,
  ai,
  attendance,
  billing,
  common,
  helpers,
  home,
  invoices,
  notifs,
  payment,
  plans,
  signin,
  support,
};

type NS = typeof namespaces;
export type AppKey = { [N in keyof NS]: `${N & string}.${keyof NS[N]["en"] & string}` }[keyof NS];

const pick = (lang: "en" | "hi") =>
  Object.fromEntries(Object.entries(namespaces).map(([name, pair]) => [name, pair[lang]]));

export const appStrings = { en: pick("en"), hi: pick("hi") };
