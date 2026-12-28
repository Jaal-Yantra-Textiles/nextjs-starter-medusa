/**
 * Sample brands and content for the shell component gallery (jyt#3033).
 * Made-up shops; the pictures are generated stripes, checks and ikat patterns
 * (public/shell-gallery). Each brand is the same `{ drawing, values, palette }`
 * a live store's backend ships, so the gallery runs the real drawing engine.
 */
import type { NavLink } from "@lib/data/website"

export type SampleBrand = {
  key: string
  name: string
  blurb: string
  fonts: { body: string; heading: string }
  theme: { shell: { styles: { drawing: "shell"; values: Record<string, Record<string, unknown>>; palette: Record<string, string> } } }
  heroImage: string
  images: string[]
}

export const WOVEN_FUTURES: SampleBrand = {
  key: "woven",
  name: "Woven Futures",
  blurb: "Plum and linen, a soft serif, pill buttons, rounded pictures.",
  fonts: { body: "Work Sans", heading: "Fraunces" },
  heroImage: "/shell-gallery/hero-plum.jpg",
  images: ["/shell-gallery/plum-stripe.jpg", "/shell-gallery/linen-check.jpg", "/shell-gallery/rose-ikat.jpg", "/shell-gallery/ochre-dots.jpg"],
  theme: {
    shell: {
      styles: {
        drawing: "shell",
        palette: {
          background: "#f4efe6",
          surface: "#ebe3d5",
          text: "#2a1f2d",
          text_muted: "#665a62",
          primary: "#5b3462",
          on_primary: "#ffffff",
          secondary: "#2a1f2d",
          on_secondary: "#f4efe6",
          accent: "#9a6a26",
          border: "#d6cbb9",
          link: "#5b3462",
        },
        values: {
          type: { body_size: "15px", h1_size: "56px", h2_size: "36px", h3_size: "24px", heading_line_height: "tight", label_case: "uppercase" },
          space: { container_width: "normal", gutter: "md" },
          shape: { radius_button: "999px", radius_card: "18px", radius_image: "14px", border_width: "1px" },
          shadow: { card: "soft", header: "soft", drawer: "strong" },
          button_primary: { style: "filled", fill: "primary", text: "on_primary", hover_fill: "#4a2a50", weight: "500", size: "md" },
          button_secondary: { style: "outline", text: "text", border: "text", hover_fill: "#2a1f2d", hover_text: "#f4efe6", size: "md" },
          link: { color: "link", underline: "hover" },
          image: { hover: "zoom", aspect: "portrait" },
          header: { shrink_on_scroll: true, height: "normal" },
          nav: { link_style: "marker", weight: "500" },
          product_card: { title_size: "15px" },
          footer: { background: "#2a1f2d", text: "#f4efe6", link_color: "#f4efe6" },
          cart: { heading: "Your bag" },
          cart_drawer: { heading: "Your bag" },
          empty_state: { title: "Nothing woven in yet", body: "Your bag is empty. Our newest weaves are a click away." },
        },
      },
    },
  },
}

export const INDIGO_NIGHT: SampleBrand = {
  key: "indigo",
  name: "Indigo Night",
  blurb: "A dark indigo store: rust accents, sharp corners, a grotesque in capitals.",
  fonts: { body: "Manrope", heading: "Space Grotesk" },
  heroImage: "/shell-gallery/hero-indigo.jpg",
  images: ["/shell-gallery/indigo-ikat.jpg", "/shell-gallery/indigo-stripe.jpg", "/shell-gallery/rust-check.jpg", "/shell-gallery/ivory-dots.jpg"],
  theme: {
    shell: {
      styles: {
        drawing: "shell",
        palette: {
          background: "#141a2e",
          surface: "#1d2540",
          text: "#f2efe7",
          text_muted: "#b9b5c6",
          primary: "#e0684b",
          on_primary: "#141a2e",
          secondary: "#f2efe7",
          on_secondary: "#141a2e",
          accent: "#e7c46b",
          border: "#34406a",
          link: "#e7c46b",
        },
        values: {
          type: { body_size: "15px", h1_size: "60px", h2_size: "38px", h3_size: "22px", heading_case: "uppercase", heading_letter_spacing: "tight", heading_line_height: "tight", label_case: "uppercase" },
          space: { container_width: "wide", gutter: "sm" },
          shape: { radius_button: "0", radius_card: "0", radius_image: "0", border_width: "1px" },
          shadow: { card: "none", header: "medium", drawer: "strong" },
          button_primary: { style: "filled", fill: "primary", text: "on_primary", case: "uppercase", letter_spacing: "wider", weight: "600", size: "lg" },
          button_secondary: { style: "underline", text: "text", case: "uppercase", letter_spacing: "wider", weight: "600" },
          link: { color: "link", underline: "always" },
          image: { hover: "fade", aspect: "square" },
          header: { shrink_on_scroll: true, height: "tall", divider: true },
          nav: { link_style: "underline", weight: "600" },
          product_card: { title_size: "14px" },
          footer: { background: "#0d1222", text: "#f2efe7", link_color: "#e7c46b" },
          cart: { heading: "Bag" },
          cart_drawer: { heading: "Bag" },
          empty_state: { title: "Your bag is empty", body: "Start with the new indigo run." },
        },
      },
    },
  },
}

export const SAMPLE_BRANDS = [WOVEN_FUTURES, INDIGO_NIGHT]

export const SAMPLE_MENU: NavLink[] = [
  {
    label: "Shop",
    href: "/store",
    children: [
      { label: "Sarees", href: "/store" },
      { label: "Stoles & scarves", href: "/store" },
      { label: "Kurtas", href: "/store" },
      { label: "Yardage", href: "/store" },
      { label: "Home linen", href: "/store" },
      { label: "Gift cards", href: "/store" },
    ],
  },
  {
    label: "Collections",
    href: "/store",
    children: [
      { label: "Monsoon weaves", href: "/store" },
      { label: "Ikat stories", href: "/store" },
      { label: "Block print", href: "/store" },
    ],
  },
  { label: "Makers", href: "/store" },
  { label: "Journal", href: "/store" },
]

export const SAMPLE_PRODUCT_NAMES = ["Handloom stole", "Ikat kurta", "Linen yardage", "Block-print saree"]
export const SAMPLE_PRICES = [2400, 3850, 1200, 9600]
