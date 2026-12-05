"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Home, Lock, MessageCircle } from "lucide-react";

import { CustomerLayout } from "@/modules/customer/components/customer-layout";
import { NewsletterSection } from "@/components/shared/newsletter-section";
import { authStorage } from "@/lib/auth/auth-storage";
import { authService } from "@/modules/auth/services/auth.service";
import { customerService } from "@/modules/customer/services/customer.service";
import { useCart } from "../../hooks/use-cart";
import { ProductVariant } from "@/modules/catalogue/types/catalogue.types";

import { CheckoutContactForm } from "./checkout-contact-form";
import { CheckoutDeliveryForm } from "./checkout-delivery-form";
import { CheckoutOrderSummary } from "./checkout-order-summary";
import { cmsService } from "@/modules/cms/services/cms.service";
import { buyNowStorage } from "../../services/buy-now-storage";
import type { CartItem } from "../../types/cart.types";

export type DeliveryMethod = "delivery" | "pickup";

export type PaymentMethod = "mtn" | "orange" | "card" | "cash";

export function CheckoutPageContent() {
  const { items: cartItems, itemCount: cartItemCount, subtotal: cartSubtotal, customerDiscountAmount: cartDiscount, customerDiscountRate, deliveryRate, deliveryEnabled, freeDeliveryThreshold, deliveryInformation, updateVariant } =
    useCart();
  const [checkoutMode, setCheckoutMode] = useState<"loading" | "cart" | "buy-now">("loading");
  const [buyNowItem, setBuyNowItem] = useState<CartItem | null>(null);

  useEffect(() => {
    const isBuyNow = new URLSearchParams(window.location.search).get("mode") === "buy-now";
    if (isBuyNow) setBuyNowItem(buyNowStorage.get());
    setCheckoutMode(isBuyNow ? "buy-now" : "cart");
  }, []);

  const isBuyNow = checkoutMode === "buy-now";
  const items = isBuyNow ? (buyNowItem ? [buyNowItem] : []) : cartItems;
  const itemCount = isBuyNow ? (buyNowItem?.quantity ?? 0) : cartItemCount;
  const subtotal = isBuyNow && buyNowItem ? (buyNowItem.variant?.price ?? buyNowItem.product.price) * buyNowItem.quantity : isBuyNow ? 0 : cartSubtotal;
  const customerDiscountAmount = isBuyNow ? Math.round(subtotal * customerDiscountRate) / 100 : cartDiscount;
  const freeDelivery = freeDeliveryThreshold > 0 && subtotal - customerDiscountAmount >= freeDeliveryThreshold;
  const deliveryFee = items.length > 0 && deliveryEnabled && !freeDelivery ? deliveryRate : 0;

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");

  const [deliveryMethod, setDeliveryMethod] =
    useState<DeliveryMethod>("delivery");

  useEffect(() => {
    if (!deliveryEnabled) setDeliveryMethod("pickup");
  }, [deliveryEnabled]);

  const [whatsappNumber, setWhatsappNumber] = useState("");

  useEffect(() => {
    void cmsService.getPublicContent().then((content) => {
      setWhatsappNumber(content["store.whatsapp_number"] ?? "");
    }).catch(() => undefined);
  }, []);

  const [termsAccepted, setTermsAccepted] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isRegisteredCustomer, setIsRegisteredCustomer] = useState(false);

  useEffect(() => {
    const token = authStorage.getStorefrontToken();
    if (!token) return;

    setIsRegisteredCustomer(true);
    void Promise.all([
      customerService.getProfile(),
      authService.getMe(),
      customerService.getAddresses().catch(() => []),
    ])
      .then(([profile, user, addresses]) => {
        setFullName(`${profile.firstName} ${profile.lastName}`.trim());
        setPhone(profile.phone ?? "");
        setEmail(user.email);
        const defaultAddress = addresses.find((savedAddress) => savedAddress.isDefault);
        if (defaultAddress) {
          setAddress(defaultAddress.address);
          setCity(defaultAddress.city);
        }
      })
      .catch((error) => {
        console.error("Unable to load account details for checkout:", error);
      });
  }, []);

  const handleVariantChange = useCallback(
    async (itemId: string, variant: ProductVariant) => {
      if (isBuyNow) {
        if (!buyNowItem || buyNowItem.id !== itemId) throw new Error("Buy Now item is no longer available.");
        const updated = { ...buyNowItem, variant, product: { ...buyNowItem.product, price: variant.price ?? buyNowItem.product.price } };
        buyNowStorage.save(updated);
        setBuyNowItem(updated);
        setErrorMessage("");
        return;
      }
      await updateVariant(itemId, variant);
      setErrorMessage("");
    },
    [updateVariant, isBuyNow, buyNowItem],
  );

  const actualDeliveryFee = deliveryMethod === "delivery" ? deliveryFee : 0;
  const actualTotal = subtotal - customerDiscountAmount + actualDeliveryFee;

  const validateCheckout = () => {
    if (items.length === 0) {
      setErrorMessage(isBuyNow ? "Select a product to buy." : "Your cart is empty.");
      return false;
    }

    if (!isRegisteredCustomer && !fullName.trim()) {
      setErrorMessage("Please enter your full name.");
      return false;
    }

    if (!isRegisteredCustomer && !phone.trim()) {
      setErrorMessage("Please enter your phone number.");
      return false;
    }

    if (!isRegisteredCustomer && !email.trim()) {
      setErrorMessage("Please enter your email address.");
      return false;
    }

    if (
      !isRegisteredCustomer &&
      (!email.includes("@") || !email.includes("."))
    ) {
      setErrorMessage("Please enter a valid email address.");
      return false;
    }

    if (deliveryMethod === "delivery" && (!address.trim() || !city.trim())) {
      setErrorMessage("Please provide your delivery address and city.");
      return false;
    }

    if (!termsAccepted) {
      setErrorMessage("Please accept the Terms & Conditions.");
      return false;
    }

    const itemWithoutVariant = items.find((item) => !item.variant?.id);

    if (itemWithoutVariant) {
      setErrorMessage(
        `Please select a variant for ${itemWithoutVariant.product.name} before checkout.`,
      );
      return false;
    }

    return true;
  };

  const handleWhatsAppOrder = () => {
    if (!validateCheckout()) return;
    const number = whatsappNumber.replace(/\D/g, "");
    if (!number) {
      setErrorMessage("The store WhatsApp number is not configured. Please contact the store before placing your order.");
      return;
    }
    const itemLines = items.map((item) =>
      `- ${item.product.name}${item.variant?.size ? ` (${item.variant.size})` : ""} × ${item.quantity}`,
    ).join("\n");
    const message = [
      "Hello Maillot Store, I would like to place this order:",
      itemLines,
      `Total: ${actualTotal.toLocaleString()} XAF`,
      `Fulfillment: ${deliveryMethod === "delivery" ? `Delivery to ${address.trim()}, ${city.trim()}` : "Store pickup"}`,
      `Name: ${fullName.trim()}`,
      `Phone: ${phone.trim()}`,
      email.trim() ? `Email: ${email.trim()}` : "",
    ].filter(Boolean).join("\n");
    window.open(`https://wa.me/${number}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <CustomerLayout>
      <main className="min-h-screen bg-white text-neutral-950">
        <section className="mx-auto max-w-[1200px] px-5 pb-0 pt-4 sm:px-8 lg:px-5">
          <div className="flex items-center gap-2 text-[9px]">
            <Link
              href="/"
              className="flex items-center gap-1.5 transition hover:text-[#D4AF37]"
            >
              <Home size={11} />
              Home
            </Link>

            <span className="text-neutral-400">›</span>

            <Link href="/cart" className="transition hover:text-[#D4AF37]">
              Cart
            </Link>

            <span className="text-neutral-400">›</span>

            <span className="font-semibold">Checkout</span>
          </div>

          <div className="mt-4">
            <h1 className="text-[25px] font-extrabold uppercase tracking-tight sm:text-[28px]">
              CHECKOUT
            </h1>

            <p className="mt-0.5 text-[11px] text-neutral-600 sm:text-[12px]">
              Please fill in the information below to complete your order.
            </p>
          </div>

          <section className="mt-4 border border-amber-300 bg-amber-50 p-3" aria-label="Payment availability">
            <p className="text-[11px] font-bold text-amber-950">Online payments are temporarily unavailable. Complete your order through WhatsApp.</p>
            <ul className="mt-2 flex flex-wrap gap-2 text-[10px] text-neutral-600">
              {["MTN Mobile Money", "Orange Money", "Bank Card", "Cash Before Delivery"].map((method) => <li key={method} className="border border-amber-200 bg-white px-2 py-1">{method} · Unavailable</li>)}
            </ul>
          </section>

          {checkoutMode === "loading" ? <p className="py-12 text-center text-sm text-neutral-500">Loading checkout...</p> : items.length === 0 ? (
            <div className="flex min-h-[350px] flex-col items-center justify-center text-center">
              <h2 className="text-[18px] font-extrabold uppercase">
                {isBuyNow ? "BUY NOW ITEM IS UNAVAILABLE" : "YOUR CART IS EMPTY"}
              </h2>

              <p className="mt-2 text-[11px] text-neutral-500">
                {isBuyNow ? "Return to a product page and select Buy Now again." : "Add products to your cart before checking out."}
              </p>

              <Link
                href="/shop"
                className="mt-5 inline-flex h-10 items-center justify-center bg-[#D4AF37] px-8 text-[10px] font-extrabold uppercase text-black transition hover:bg-[#c49f25]"
              >
                CONTINUE SHOPPING
              </Link>
            </div>
          ) : (
            <div className="mt-3 grid gap-6 lg:grid-cols-[1fr_390px]">
              <div className="min-w-0 rounded-[8px] border border-neutral-200 px-4 py-3 sm:px-5">
                {isRegisteredCustomer ? (
                  <section className="rounded-md border border-neutral-200 p-4">
                    <h2 className="text-sm font-semibold">Account contact</h2>
                    <p className="mt-1 text-xs text-neutral-600">
                      Your order will be linked to your customer account. Guest
                      contact details are not required.
                    </p>
                    {(fullName || email || phone) && (
                      <p className="mt-2 text-xs text-neutral-700">
                        {[fullName, email, phone].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </section>
                ) : (
                  <CheckoutContactForm
                    fullName={fullName}
                    phone={phone}
                    email={email}
                    onFullNameChange={setFullName}
                    onPhoneChange={setPhone}
                    onEmailChange={setEmail}
                  />
                )}

                <CheckoutDeliveryForm
                  deliveryMethod={deliveryMethod}
                  onDeliveryMethodChange={setDeliveryMethod}
                  address={address}
                  city={city}
                  postalCode={postalCode}
                  onAddressChange={setAddress}
                  onCityChange={setCity}
                  onPostalCodeChange={setPostalCode}
                deliveryEnabled={deliveryEnabled}
                deliveryFee={deliveryFee}
                freeDeliveryThreshold={freeDeliveryThreshold}
                freeDelivery={freeDelivery}
                deliveryInformation={deliveryInformation}
                />

                <label className="mt-5 flex items-center gap-2 text-xs"><input type="checkbox" checked={termsAccepted} onChange={(event) => setTermsAccepted(event.target.checked)} className="h-4 w-4 accent-[#D4AF37]"/>I agree to the Terms &amp; Conditions <span className="text-red-500">*</span></label>

                {errorMessage && (
                  <div className="mt-3 rounded-[4px] border border-red-200 bg-red-50 px-3 py-2 text-[10px] text-red-700">
                    {errorMessage}
                  </div>
                )}

                <button
                  type="button"
                  disabled={!termsAccepted}
                  onClick={handleWhatsAppOrder}
                  className="mt-3 flex h-9 w-full items-center justify-center gap-2 rounded-[4px] bg-[#D4AF37] text-[10px] font-extrabold uppercase text-black transition hover:bg-[#c49f25] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <MessageCircle size={13} />
                  ORDER THROUGH WHATSAPP
                </button>

                <div className="mt-3 flex items-center justify-center gap-1.5 text-center text-[9px] text-neutral-600">
                  <Lock size={11} />
                  Online payment is temporarily unavailable. Complete your order through WhatsApp.
                </div>
              </div>

              <div className="lg:sticky lg:top-4 lg:self-start">
                <CheckoutOrderSummary
                  items={items}
                  itemCount={itemCount}
                  subtotal={subtotal}
                  deliveryFee={actualDeliveryFee}
                  customerDiscountAmount={customerDiscountAmount}
                  total={actualTotal}
                  onVariantChange={handleVariantChange}
                  buyNow={isBuyNow}
                />
              </div>
            </div>
          )}
        </section>

        <NewsletterSection />

      </main>
    </CustomerLayout>
  );
}
