import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Image,
  KeyboardAvoidingView,
  Linking,
  NativeModules,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Location from "expo-location";
import MapView, { Marker, Polyline } from "react-native-maps";

const heroImage = require("./assets/h9-chicken-hero.png");
const logoImage = require("./assets/h9-logo.png");
const feastImage = require("./assets/h9-food-feast.png");
const chickenImage = require("./assets/h9-food-chicken.png");
const chickenCardImage = require("./assets/h9-food-card.png");
const chipsImage = require("./assets/h9-food-chips.png");
const drinkImage = require("./assets/h9-food-drink.png");

const API_TIMEOUT_MS = 12000;

const H9_PICKUP_LOCATION = {
  latitude: 7.15461,
  longitude: 0.47367,
  title: "H9 Chicken Pickup",
  address: "Ahado, Hohoe",
};

function cleanBaseUrl(url) {
  return String(url || "").replace(/\/+$/, "");
}

function hostFromUrl(url) {
  const match = String(url || "").match(/^[a-z]+:\/\/(?:\[([^\]]+)\]|([^/:?]+))/i);
  return match?.[1] || match?.[2] || null;
}

function getExpoDevHost() {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    return window.location.hostname;
  }

  return hostFromUrl(NativeModules?.SourceCode?.scriptURL);
}

function buildApiBaseUrls() {
  const configuredUrl = cleanBaseUrl(process.env.EXPO_PUBLIC_API_URL);
  const expoHost = getExpoDevHost();
  const urls = [
    configuredUrl,
    expoHost ? `http://${expoHost}:4000` : null,
    Platform.OS === "android" ? "http://10.0.2.2:4000" : null,
    "http://192.168.1.235:4000",
    "http://172.20.10.4:4000",
    Platform.OS === "web" ? "http://127.0.0.1:4000" : null,
  ].filter(Boolean);

  return [...new Set(urls.map(cleanBaseUrl))];
}

const API_BASE_URLS = buildApiBaseUrls();

const momoMerchantFallback = {
  merchantId: "1234567",
  momoNumber: "059 123 4567",
};

const categories = ["All", "Signature Chicken", "Combo Meals", "Rice Meals", "Sides & Drinks"];

const products = [
  {
    id: "gold-crunch-burger",
    name: "Pepper Chicken",
    category: "Signature Chicken",
    price: 50,
    subtitle: "From GHC 50",
    description: "Fresh kpakposhito pepper sauce tossed with crispy chicken.",
    sizes: [
      { label: "2 Pieces", price: 50 },
      { label: "4 Pieces", price: 90 },
      { label: "8 Pieces", price: 150 },
    ],
  },
  {
    id: "h9-zinger-stack",
    name: "Honey Pepper Chicken",
    category: "Signature Chicken",
    price: 55,
    subtitle: "From GHC 55",
    description: "Sweet heat glaze, crispy coating, and H9 house spice.",
    sizes: [
      { label: "2 Pieces", price: 55 },
      { label: "4 Pieces", price: 95 },
      { label: "8 Pieces", price: 160 },
    ],
  },
  {
    id: "golden-wings",
    name: "Garlic Butter Chicken",
    category: "Signature Chicken",
    price: 60,
    subtitle: "From GHC 60",
    description: "Golden chicken tossed in warm garlic butter and herbs.",
    sizes: [
      { label: "2 Pieces", price: 60 },
      { label: "4 Pieces", price: 105 },
      { label: "8 Pieces", price: 170 },
    ],
  },
  {
    id: "spicy-duo-box",
    name: "H9 Feast Box",
    category: "Combo Meals",
    price: 120,
    subtitle: "4 pieces, chips, dips, drinks",
    description: "A premium sharing box with chicken, chips, dips, and cold drinks.",
    sizes: [
      { label: "Classic Box", price: 120 },
      { label: "Family Box", price: 220 },
    ],
  },
  {
    id: "h9-classic-bucket",
    name: "8 Pieces Bucket",
    category: "Combo Meals",
    price: 150,
    subtitle: "Serves 2-3 people",
    description: "Crispy golden pieces served with H9 pepper sauce.",
    sizes: [
      { label: "8 Pieces", price: 150 },
      { label: "12 Pieces", price: 220 },
    ],
  },
  {
    id: "loaded-fries",
    name: "Chips Large",
    category: "Sides & Drinks",
    price: 20,
    subtitle: "Crispy potato chips",
    description: "Fresh hot chips with H9 seasoning.",
    sizes: [{ label: "Large", price: 20 }],
  },
  {
    id: "orange-fizz",
    name: "Coke 500ml",
    category: "Sides & Drinks",
    price: 10,
    subtitle: "Cold drink",
    description: "Cold refreshment for your order.",
    sizes: [{ label: "500ml", price: 10 }],
  },
  {
    id: "black-gold-shake",
    name: "Jollof Rice",
    category: "Rice Meals",
    price: 35,
    subtitle: "Spiced rice meal",
    description: "H9 jollof rice with signature sauce.",
    sizes: [{ label: "Regular", price: 35 }],
  },
];

const categoryTiles = [
  { label: "Signature Chicken", short: "Signature" },
  { label: "Combo Meals", short: "Combo" },
  { label: "Rice Meals", short: "Rice" },
  { label: "Sides & Drinks", short: "Sides" },
];

function productFromMenuItem(item) {
  const local = products.find((product) => product.id === item.id);
  const baseSize = local?.sizes?.[0] || { label: "Regular", price: item.price };

  return {
    ...(local || {}),
    id: item.id,
    name: item.name,
    category: item.category,
    price: item.price,
    subtitle: local?.subtitle || `GHC ${item.price}`,
    description: item.description || local?.description || "Fresh H9 Chicken menu item.",
    sizes: local?.sizes?.length
      ? local.sizes.map((size, index) => (index === 0 ? { ...size, price: item.price } : size))
      : [{ ...baseSize, price: item.price }],
  };
}

function productImage(product) {
  const name = String(product?.name || "").toLowerCase();
  const categoryName = String(product?.category || "").toLowerCase();

  if (name.includes("chips")) return chipsImage;
  if (name.includes("coke") || name.includes("drink")) return drinkImage;
  if (name.includes("feast") || name.includes("bucket") || categoryName.includes("combo")) return feastImage;
  if (name.includes("jollof") || categoryName.includes("rice")) return feastImage;
  return chickenCardImage;
}

function currency(value) {
  return `GHC ${Number(value || 0).toFixed(2)}`;
}

function compactCurrency(value) {
  return `GHC ${Number(value || 0).toFixed(0)}`;
}

async function fetchJson(path, options = {}) {
  let lastError;

  for (const baseUrl of API_BASE_URLS) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

    try {
      const response = await fetch(`${baseUrl}${path}`, {
        ...options,
        signal: controller.signal,
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const error = new Error(data?.error?.message || `Request failed with ${response.status}`);
        error.fromApi = true;
        throw error;
      }

      return data;
    } catch (error) {
      if (error.fromApi) throw error;

      lastError =
        error.name === "AbortError"
          ? new Error("H9 API did not respond before the request timed out.")
          : error;
    } finally {
      clearTimeout(timeout);
    }
  }

  throw new Error(
    `H9 API could not be reached from this phone. Make sure your iPhone and computer are on the same Wi-Fi and the API is running. Tried: ${API_BASE_URLS.join(", ")}. ${lastError?.message || ""}`.trim()
  );
}

export default function App() {
  const [screen, setScreen] = useState("splash");
  const [category, setCategory] = useState("Signature Chicken");
  const [menuView, setMenuView] = useState("list");
  const [menuSearchOpen, setMenuSearchOpen] = useState(false);
  const [menuSearchText, setMenuSearchText] = useState("");
  const [menuProducts, setMenuProducts] = useState(products);
  const [menuCategories, setMenuCategories] = useState(categories);
  const [selectedProduct, setSelectedProduct] = useState(products[0]);
  const [selectedSize, setSelectedSize] = useState(products[0].sizes[0]);
  const [extras, setExtras] = useState({ sauce: false });
  const [qty, setQty] = useState(1);
  const [cart, setCart] = useState([]);
  const [activeOrder, setActiveOrder] = useState(null);
  const [orders, setOrders] = useState([]);
  const [momoMerchant, setMomoMerchant] = useState(momoMerchantFallback);
  const [paymentForm, setPaymentForm] = useState({ senderName: "", senderPhone: "", submittedReference: "" });
  const [deliveryPin, setDeliveryPin] = useState(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [riderLocation, setRiderLocation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [checkout, setCheckout] = useState({
    name: "Michael Mensah",
    phone: "059 123 4567",
    fulfillment: "Delivery",
    location: "East Legon, Accra",
    notes: "",
    payment: "Manual mobile money",
  });

  useEffect(() => {
    const timer = setTimeout(() => setScreen("home"), 900);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadMenu() {
      try {
        const data = await fetchJson("/menu");
        if (cancelled) return;

        const nextProducts = data.items.map(productFromMenuItem);
        if (!nextProducts.length) return;

        const nextCategories = ["All", ...data.categories.map((item) => item.name)];
        setMenuProducts(nextProducts);
        setMenuCategories(nextCategories);
        setCategory((current) => (nextCategories.includes(current) ? current : nextCategories[1] || "All"));
        setSelectedProduct(nextProducts[0]);
        setSelectedSize(nextProducts[0].sizes[0]);
      } catch {
        // Keep bundled fallback menu if the API is temporarily unavailable.
      }
    }

    loadMenu();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!activeOrder?.orderNumber || !["tracking", "live"].includes(screen)) return undefined;

    let cancelled = false;
    async function loadTracking() {
      try {
        const data = await fetchJson(`/orders/${activeOrder.orderNumber}/tracking`);
        if (cancelled) return;

        setActiveOrder(data.order);
        setRiderLocation(data.riderLocation || null);
        setOrders((current) =>
          current.map((order) => (order.orderNumber === data.order.orderNumber ? data.order : order))
        );
      } catch {
        // Tracking refresh is best-effort; the visible order remains usable if the network blips.
      }
    }

    loadTracking();
    const interval = setInterval(loadTracking, 15000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [activeOrder?.orderNumber, screen]);

  const filteredProducts = useMemo(
    () => (category === "All" ? menuProducts : menuProducts.filter((product) => product.category === category)),
    [category, menuProducts]
  );
  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const deliveryFee = checkout.fulfillment === "Delivery" && subtotal > 0 ? 10 : 0;
  const total = subtotal + deliveryFee;

  function openProduct(product) {
    setSelectedProduct(product);
    setSelectedSize(product.sizes[0]);
    setExtras({ sauce: false });
    setQty(1);
    setScreen("detail");
  }

  function currentDetailPrice() {
    return selectedSize.price + (extras.sauce ? 5 : 0);
  }

  function addCartLine({ product, size, selectedExtras = [], quantity = 1 }) {
    const optionLabel = size.label;
    const extraNames = selectedExtras.filter(Boolean);
    const lineId = `${product.id}-${optionLabel}-${extraNames.join("-") || "plain"}`;
    const extraTotal = extraNames.includes("Extra Pepper Sauce") ? 5 : 0;
    const item = {
      id: product.id,
      lineId,
      name: product.name,
      optionLabel,
      extras: extraNames,
      price: size.price + extraTotal,
      qty: quantity,
    };

    setCart((current) => {
      const existing = current.find((entry) => entry.lineId === lineId);
      if (!existing) return [...current, item];
      return current.map((entry) => (entry.lineId === lineId ? { ...entry, qty: entry.qty + quantity } : entry));
    });
  }

  function addToCart() {
    addCartLine({
      product: selectedProduct,
      quantity: qty,
      selectedExtras: [extras.sauce ? "Extra Pepper Sauce" : ""],
      size: selectedSize,
    });
    setScreen("cart");
  }

  function addProductToCart(product) {
    addCartLine({ product, size: product.sizes[0] || { label: "Regular", price: product.price } });
  }

  function removeCartItem(lineId) {
    setCart((current) => current.filter((item) => item.lineId !== lineId));
  }

  async function requestDeliveryLocation() {
    setLocationLoading(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        setDeliveryPin(null);
        Alert.alert(
          "Precise location required",
          "Delivery requires your phone location so the rider can find you. You can choose Pickup instead."
        );
        return null;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      const pin = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        confirmedAt: new Date().toISOString(),
      };

      setDeliveryPin(pin);
      return pin;
    } catch (error) {
      Alert.alert("Location unavailable", error.message || "Could not detect your current location.");
      return null;
    } finally {
      setLocationLoading(false);
    }
  }

  async function placeOrder() {
    if (!cart.length) {
      Alert.alert("Cart is empty", "Add your H9 favorites first.");
      return;
    }
    if (!checkout.name.trim() || !checkout.phone.trim() || !checkout.location.trim()) {
      Alert.alert("Missing details", "Name, phone, and delivery/pickup location are required.");
      return;
    }
    const orderPin = checkout.fulfillment === "Delivery" ? deliveryPin || (await requestDeliveryLocation()) : null;
    if (checkout.fulfillment === "Delivery" && !orderPin) return;

    setLoading(true);
    try {
      const data = await fetchJson("/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: { name: checkout.name, phone: checkout.phone },
          orderType: checkout.fulfillment,
          deliveryAddress: checkout.location,
          deliveryLatitude: checkout.fulfillment === "Delivery" ? orderPin.latitude : null,
          deliveryLongitude: checkout.fulfillment === "Delivery" ? orderPin.longitude : null,
          deliveryNotes: checkout.notes,
          paymentMethod: checkout.payment,
          items: cart.map((item) => ({ id: item.id, qty: item.qty })),
        }),
      });

      setActiveOrder(data.order);
      setMomoMerchant(data.momoMerchant || momoMerchantFallback);
      setOrders((current) => [data.order, ...current]);
      setPaymentForm({
        senderName: checkout.name,
        senderPhone: checkout.phone,
        submittedReference: data.order.orderNumber,
      });
      setCart([]);

      if (data.order.paymentMethod === "Manual mobile money") setScreen("payment");
      else setScreen("tracking");
    } catch (error) {
      Alert.alert("Order failed", error.message);
    } finally {
      setLoading(false);
    }
  }

  async function submitPayment() {
    if (!activeOrder) return;
    if (!paymentForm.senderName.trim() || !paymentForm.senderPhone.trim()) {
      Alert.alert("Missing payment details", "Enter the name and MoMo number used for payment.");
      return;
    }

    setLoading(true);
    try {
      const data = await fetchJson(`/orders/${activeOrder.orderNumber}/payment-submissions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(paymentForm),
      });

      setActiveOrder(data.order);
      setOrders((current) =>
        current.map((order) => (order.orderNumber === data.order.orderNumber ? data.order : order))
      );
      setScreen("tracking");
    } catch (error) {
      Alert.alert("Payment failed", error.message);
    } finally {
      setLoading(false);
    }
  }

  function goTab(next) {
    setScreen(next);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.flex}>
        {screen === "splash" ? (
          <SplashScreen />
        ) : (
          <>
            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
              {screen === "home" && (
                <HomeScreen
                  categories={menuCategories}
                  cartCount={cartCount}
                  featured={menuProducts[3] || menuProducts[0]}
                  products={menuProducts}
                  onNotify={() => Alert.alert("Notifications", "You have no new notifications yet.")}
                  onLocationMap={() => setScreen("live")}
                  onCategory={(value) => {
                    setCategory(value);
                    setScreen("menu");
                  }}
                  onProduct={openProduct}
                />
              )}
              {screen === "menu" && (
                <MenuScreen
                  cartCount={cartCount}
                  category={category}
                  categories={menuCategories}
                  menuView={menuView}
                  products={filteredProducts}
                  searchOpen={menuSearchOpen}
                  searchText={menuSearchText}
                  onCart={() => setScreen("cart")}
                  onCategory={setCategory}
                  onQuickAdd={addProductToCart}
                  onProduct={openProduct}
                  onSearch={() => setMenuSearchOpen((current) => !current)}
                  onSearchText={setMenuSearchText}
                  onView={setMenuView}
                />
              )}
              {screen === "detail" && (
                <DetailScreen
                  extras={extras}
                  product={selectedProduct}
                  qty={qty}
                  selectedSize={selectedSize}
                  total={currentDetailPrice()}
                  onBack={() => setScreen("menu")}
                  onCart={() => setScreen("cart")}
                  onExtra={(key) => setExtras((current) => ({ ...current, [key]: !current[key] }))}
                  onQty={setQty}
                  onSize={setSelectedSize}
                  onSubmit={addToCart}
                />
              )}
              {screen === "cart" && (
                <CartScreen
                  cart={cart}
                  deliveryFee={deliveryFee}
                  subtotal={subtotal}
                  total={total}
                  onBack={() => setScreen("menu")}
                  onCheckout={() => setScreen("checkout")}
                  onRemove={removeCartItem}
                />
              )}
              {screen === "checkout" && (
                <CheckoutScreen
                  checkout={checkout}
                  deliveryFee={deliveryFee}
                  loading={loading}
                  locationLoading={locationLoading}
                  deliveryPin={deliveryPin}
                  subtotal={subtotal}
                  total={total}
                  onBack={() => setScreen("cart")}
                  onChange={setCheckout}
                  onUseLocation={requestDeliveryLocation}
                  onSubmit={placeOrder}
                />
              )}
              {screen === "payment" && activeOrder && (
                <PaymentScreen
                  merchant={momoMerchant}
                  order={activeOrder}
                  onBack={() => setScreen("checkout")}
                  onPaid={() => setScreen("confirmPayment")}
                />
              )}
              {screen === "confirmPayment" && activeOrder && (
                <ConfirmPaymentScreen
                  form={paymentForm}
                  loading={loading}
                  order={activeOrder}
                  onBack={() => setScreen("payment")}
                  onChange={setPaymentForm}
                  onSubmit={submitPayment}
                />
              )}
              {screen === "tracking" && (
                <TrackingScreen
                  order={activeOrder}
                  onDetails={() => setScreen("orders")}
                  onLive={() => setScreen("live")}
                />
              )}
              {screen === "live" && <LiveTrackingScreen order={activeOrder} riderLocation={riderLocation} />}
              {screen === "orders" && <OrdersScreen orders={orders} onTrack={(order) => { setActiveOrder(order); setScreen("tracking"); }} />}
              {screen === "profile" && <ProfileScreen />}
            </ScrollView>
            <BottomNav active={screen} cartCount={cartCount} onTab={goTab} />
          </>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function SplashScreen() {
  return (
    <View style={styles.splash}>
      <Image source={logoImage} style={styles.splashLogo} />
      <Text style={styles.tagline}>CRISPY. JUICY. UNFORGETTABLE.</Text>
      <View style={styles.loadingTrack}>
        <View style={styles.loadingFill} />
      </View>
      <Text style={styles.loadingText}>LOADING...</Text>
    </View>
  );
}

function AppHeader({ cartCount, leading, onBack, onCart, onLocationPress, onNotify, onSearch, showLocation, subtitle, title }) {
  return (
    <View style={styles.header}>
      {leading ? (
        leading
      ) : onBack ? (
        <Pressable style={styles.iconButton} onPress={onBack}>
          <Text style={styles.iconText}>Back</Text>
        </Pressable>
      ) : showLocation ? (
        <Pressable style={styles.locationBlock} onPress={onLocationPress}>
          <LocationPinIcon />
          <View>
            <Text style={styles.goldSmall}>Deliver to</Text>
            <AnimatedLocationText />
          </View>
        </Pressable>
      ) : (
        <View style={styles.headerSpacer} />
      )}
      <View style={styles.headerCenter}>
        {title ? <Text style={styles.headerTitle}>{title}</Text> : null}
        {subtitle ? <Text style={styles.goldSmall}>{subtitle}</Text> : null}
      </View>
      <View style={styles.headerActions}>
        {onSearch ? (
          <Pressable style={styles.roundIconButton} onPress={onSearch}>
            <SearchIcon />
          </Pressable>
        ) : null}
        {onNotify ? (
          <Pressable style={styles.roundIconButton} onPress={onNotify}>
            <BellIcon />
            <Text style={styles.notificationDot}>2</Text>
          </Pressable>
        ) : null}
        {onCart ? (
          <Pressable style={styles.roundIconButton} onPress={onCart}>
            <CartIcon />
            {cartCount ? <Text style={styles.cartBadge}>{cartCount}</Text> : null}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function HomeScreen({ categories: visibleCategories, cartCount, featured, products: menuProducts, onCategory, onLocationMap, onNotify, onProduct }) {
  const popular = menuProducts.filter((item) => item.category === "Signature Chicken").slice(0, 3);
  const tiles = visibleCategories.filter((item) => item !== "All").slice(0, 4);

  return (
    <View>
      <AppHeader cartCount={cartCount} onLocationPress={onLocationMap} onNotify={onNotify} showLocation />
      <View style={styles.homeIntro}>
        <Text style={styles.greeting}>Hello, Michael</Text>
        <Text style={styles.homeTitle}>
          What are you{"\n"}<Text style={styles.homeTitleGold}>craving today?</Text>
        </Text>
      </View>
      <Pressable style={styles.specialCard} onPress={() => onProduct(featured)}>
        <View style={styles.specialCopy}>
          <Text style={styles.goldSmall}>TODAY'S SPECIAL</Text>
          <Text style={styles.specialTitle}>H9 Feast Box</Text>
          {["4 Pieces Chicken", "Jollof Rice", "Chips", "2 Dips", "2 Drinks"].map((line) => (
            <View key={line} style={styles.specialBulletRow}>
              <Text style={styles.specialBullet}>*</Text>
              <Text style={styles.specialLine}>{line}</Text>
            </View>
          ))}
          <Text style={styles.specialPrice}>GHC 120</Text>
        </View>
        <Image source={feastImage} style={styles.specialImage} />
      </Pressable>

      <SectionRow title="Popular right now" titleIcon={<FireIcon />} onViewAll={() => onCategory("Signature Chicken")} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.popularRow}>
        {popular.map((item) => (
          <Pressable key={item.id} style={styles.popularCard} onPress={() => onProduct(item)}>
            <Image source={productImage(item)} style={styles.popularImage} />
            <Text style={styles.popularName}>{item.name}</Text>
            <Text style={styles.goldSmall}>{item.subtitle}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <SectionRow title="Categories" onViewAll={() => onCategory("All")} />
      <View style={styles.categoryGrid}>
        {tiles.map((item) => (
          <Pressable key={item} style={styles.categoryTile} onPress={() => onCategory(item)}>
            <View style={styles.categoryIcon}>
              <CategoryIcon label={item} />
            </View>
            <Text style={styles.categoryText}>{item}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function MenuScreen({
  cartCount,
  category,
  categories: visibleCategories,
  menuView,
  products: visibleProducts,
  searchOpen,
  searchText,
  onCart,
  onCategory,
  onProduct,
  onQuickAdd,
  onSearch,
  onSearchText,
  onView,
}) {
  const searchedProducts = visibleProducts.filter((item) => {
    const query = searchText.trim().toLowerCase();
    if (!query) return true;
    return [item.name, item.description, item.category].some((value) => String(value || "").toLowerCase().includes(query));
  });

  return (
    <View>
      <AppHeader
        title="Menu"
        cartCount={cartCount}
        leading={<ViewSelector active={menuView} onChange={onView} />}
        onCart={onCart}
        onSearch={onSearch}
      />
      {searchOpen ? (
        <View style={styles.menuSearchBar}>
          <SearchIcon />
          <TextInput
            autoFocus
            placeholder="Search chicken, combos, sides..."
            placeholderTextColor="#7b766d"
            style={styles.menuSearchInput}
            value={searchText}
            onChangeText={onSearchText}
          />
          {searchText ? (
            <Pressable style={styles.searchClearButton} onPress={() => onSearchText("")}>
              <Text style={styles.searchClearText}>Clear</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {visibleCategories.map((item) => (
          <Pressable key={item} style={[styles.chip, category === item && styles.chipActive]} onPress={() => onCategory(item)}>
            <Text style={[styles.chipText, category === item && styles.chipTextActive]}>{item}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <Text style={styles.menuTitle}>{category === "All" ? "All Menu" : category}</Text>
      {menuView === "grid" ? (
        <View style={styles.menuGrid}>
          {searchedProducts.map((item) => (
            <View key={item.id} style={styles.menuGridCard}>
              <Pressable onPress={() => onProduct(item)}>
                <Image source={productImage(item)} style={styles.menuGridImage} />
                <Text style={styles.menuName}>{item.name}</Text>
                <Text style={styles.goldText}>{compactCurrency(item.price)}</Text>
              </Pressable>
              <Pressable style={styles.addCircle} onPress={() => onQuickAdd(item)}>
                <Text style={styles.addCircleText}>+</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : (
        searchedProducts.map((item) => (
          <View key={item.id} style={styles.menuRow}>
            <Pressable style={styles.menuPressArea} onPress={() => onProduct(item)}>
              <Image source={productImage(item)} style={styles.menuImage} />
              <View style={styles.menuBody}>
                <Text style={styles.menuName}>{item.name}</Text>
                <Text style={styles.menuDesc}>{item.description}</Text>
                <Text style={styles.goldText}>{compactCurrency(item.price)}</Text>
              </View>
            </Pressable>
            <Pressable style={styles.addCircle} onPress={() => onQuickAdd(item)}>
              <Text style={styles.addCircleText}>+</Text>
            </Pressable>
          </View>
        ))
      )}
      {!searchedProducts.length ? (
        <EmptyPanel title="No menu items found" text="Try another search or choose a different category." />
      ) : null}
    </View>
  );
}

function DetailScreen({ extras, product, qty, selectedSize, total, onBack, onCart, onExtra, onQty, onSize, onSubmit }) {
  return (
    <View>
      <AppHeader cartCount={0} onBack={onBack} onCart={onCart} />
      <Image source={chickenImage} style={styles.detailHero} />
      <View style={styles.detailPanel}>
        <Text style={styles.detailTitle}>{product.name}</Text>
        <Text style={styles.detailDesc}>{product.description}</Text>
        <Text style={styles.detailSection}>Choose size</Text>
        {product.sizes.map((size) => (
          <Pressable key={size.label} style={[styles.sizeRow, selectedSize.label === size.label && styles.sizeRowActive]} onPress={() => onSize(size)}>
            <Text style={styles.sizeText}>{size.label}</Text>
            <View style={styles.rowCenter}>
              <Text style={styles.goldText}>{compactCurrency(size.price)}</Text>
              <View style={[styles.radio, selectedSize.label === size.label && styles.radioActive]} />
            </View>
          </Pressable>
        ))}
        <Text style={styles.detailSection}>Add extra</Text>
        <ExtraRow active={extras.sauce} label="Extra Pepper Sauce" price="+GHC 5" onPress={() => onExtra("sauce")} />
        <View style={styles.addBar}>
          <View style={styles.qtyStepper}>
            <Pressable onPress={() => onQty(Math.max(1, qty - 1))}>
              <Text style={styles.stepText}>-</Text>
            </Pressable>
            <Text style={styles.qtyText}>{qty}</Text>
            <Pressable onPress={() => onQty(qty + 1)}>
              <Text style={styles.stepText}>+</Text>
            </Pressable>
          </View>
          <Pressable style={styles.addButton} onPress={onSubmit}>
            <Text style={styles.addButtonText}>Add to cart</Text>
            <Text style={styles.addButtonText}>{compactCurrency(total * qty)}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function CartScreen({ cart, deliveryFee, subtotal, total, onBack, onCheckout, onRemove }) {
  return (
    <View>
      <AppHeader title="Your Cart" onBack={onBack} />
      {!cart.length ? (
        <EmptyPanel title="Your cart is empty" text="Add crispy H9 favorites from the menu." />
      ) : null}
      {cart.map((item) => (
        <View key={item.lineId} style={styles.cartRow}>
          <Image source={productImage(item)} style={styles.cartImage} />
          <View style={styles.cartBody}>
            <Text style={styles.cartName}>{item.name}</Text>
            <Text style={styles.menuDesc}>{item.optionLabel}</Text>
            {item.extras.map((extra) => <Text key={extra} style={styles.menuDesc}>{extra}</Text>)}
            <Text style={styles.goldText}>{compactCurrency(item.price)}</Text>
          </View>
          <View style={styles.cartQty}>
            <Text style={styles.qtyText}>{item.qty}</Text>
            <Pressable onPress={() => onRemove(item.lineId)}>
              <Text style={styles.removeText}>Remove</Text>
            </Pressable>
          </View>
        </View>
      ))}
      <Summary subtotal={subtotal} deliveryFee={deliveryFee} total={total} />
      <Pressable style={[styles.wideButton, !cart.length && styles.disabled]} disabled={!cart.length} onPress={onCheckout}>
        <Text style={styles.wideButtonText}>Proceed to checkout</Text>
      </Pressable>
    </View>
  );
}

function CheckoutScreen({
  checkout,
  deliveryFee,
  loading,
  locationLoading,
  deliveryPin,
  subtotal,
  total,
  onBack,
  onChange,
  onSubmit,
  onUseLocation,
}) {
  return (
    <View>
      <AppHeader title="Checkout" onBack={onBack} />
      <Text style={styles.detailSection}>Delivery or pickup</Text>
      <ChoiceCard active={checkout.fulfillment === "Delivery"} title="Delivery" text="Precise phone location is required" onPress={() => onChange({ ...checkout, fulfillment: "Delivery" })} />
      <ChoiceCard active={checkout.fulfillment === "Pickup"} title="Pickup" text="Pick up at our location" onPress={() => onChange({ ...checkout, fulfillment: "Pickup" })} />
      <Text style={styles.detailSection}>Delivery address</Text>
      <FormInput label="Customer name" value={checkout.name} onChangeText={(name) => onChange({ ...checkout, name })} />
      <FormInput label="Phone number" value={checkout.phone} onChangeText={(phone) => onChange({ ...checkout, phone })} keyboardType="phone-pad" />
      <FormInput label="Address or pickup note" value={checkout.location} onChangeText={(location) => onChange({ ...checkout, location })} />
      <FormInput label="Delivery notes (optional)" value={checkout.notes} onChangeText={(notes) => onChange({ ...checkout, notes })} />
      {checkout.fulfillment === "Delivery" ? (
        <View style={styles.locationCard}>
          <View style={styles.paymentLine}>
            <Text style={styles.cardValue}>Precise delivery pin</Text>
            <Text style={deliveryPin ? styles.available : styles.busy}>{deliveryPin ? "Confirmed" : "Required"}</Text>
          </View>
          <Text style={styles.menuDesc}>
            H9 Chicken needs your phone location so the rider can navigate to the correct delivery point.
          </Text>
          {deliveryPin ? (
            <Text style={styles.menuDesc}>
              Pin: {deliveryPin.latitude.toFixed(5)}, {deliveryPin.longitude.toFixed(5)}
            </Text>
          ) : (
            <Text style={styles.menuDesc}>If you do not want to share location, choose Pickup instead.</Text>
          )}
          <Pressable style={[styles.outlineGoldButton, locationLoading && styles.disabled]} disabled={locationLoading} onPress={onUseLocation}>
            <Text style={styles.outlineGoldText}>{locationLoading ? "Detecting..." : "Confirm Delivery Pin"}</Text>
          </Pressable>
        </View>
      ) : null}
      <Text style={styles.detailSection}>Payment method</Text>
      <ChoiceCard active={checkout.payment === "Manual mobile money"} title="MTN MoMo (Manual)" text="Submit payment details after transfer" onPress={() => onChange({ ...checkout, payment: "Manual mobile money" })} />
      <ChoiceCard active={checkout.payment === "Cash on delivery"} title="Cash on delivery" text="Pay when order arrives" onPress={() => onChange({ ...checkout, payment: "Cash on delivery" })} />
      <Summary subtotal={subtotal} deliveryFee={deliveryFee} total={total} />
      <Pressable style={[styles.wideButton, (loading || locationLoading) && styles.disabled]} disabled={loading || locationLoading} onPress={onSubmit}>
        <Text style={styles.wideButtonText}>
          {locationLoading ? "Confirming location..." : loading ? "Creating order..." : "Continue to payment"}
        </Text>
      </Pressable>
    </View>
  );
}

function PaymentScreen({ merchant, order, onBack, onPaid }) {
  return (
    <View>
      <AppHeader title="Payment" onBack={onBack} />
      <View style={styles.paymentPanel}>
        <Text style={styles.paymentTitle}>Pay with MTN MoMo</Text>
        <Text style={styles.menuDesc}>Use the order number below as your MoMo reference.</Text>
        <Instruction number="1" text="Dial *170# or use the MoMo app" />
        <Instruction number="2" text="Pay to Merchant ID / Number below" />
        <Instruction number="3" text="Enter the order number as reference" />
        <Instruction number="4" text="Complete the payment" />
        <View style={styles.paymentLine}>
          <Text style={styles.menuDesc}>Merchant ID</Text>
          <Text style={styles.cardValue}>{merchant.merchantId}</Text>
        </View>
        <View style={styles.paymentLine}>
          <Text style={styles.menuDesc}>MoMo Number</Text>
          <Text style={styles.cardValue}>{merchant.momoNumber}</Text>
        </View>
        <View style={styles.referenceBox}>
          <Text style={styles.menuDesc}>Order Number (Use as Reference)</Text>
          <Text style={styles.referenceText}>{order.orderNumber}</Text>
        </View>
        <View style={styles.paymentLine}>
          <Text style={styles.menuDesc}>Total Amount</Text>
          <Text style={styles.totalGold}>{compactCurrency(order.total)}</Text>
        </View>
      </View>
      <Pressable style={styles.wideButton} onPress={onPaid}>
        <Text style={styles.wideButtonText}>I Have Paid</Text>
      </Pressable>
    </View>
  );
}

function ConfirmPaymentScreen({ form, loading, order, onBack, onChange, onSubmit }) {
  return (
    <View>
      <AppHeader title="Confirm Payment" onBack={onBack} />
      <View style={styles.paymentPanel}>
        <Text style={styles.menuDescCenter}>Kindly provide the details below after sending your MoMo payment.</Text>
        <FormInput editable={false} label="Order Number" value={order.orderNumber} />
        <FormInput editable={false} label="Amount" value={currency(order.total)} />
        <FormInput label="Name used to send payment" value={form.senderName} onChangeText={(senderName) => onChange({ ...form, senderName })} />
        <FormInput label="MoMo Number used" value={form.senderPhone} onChangeText={(senderPhone) => onChange({ ...form, senderPhone })} keyboardType="phone-pad" />
        <FormInput label="Payment Reference (optional)" value={form.submittedReference} onChangeText={(submittedReference) => onChange({ ...form, submittedReference })} />
      </View>
      <Pressable style={[styles.wideButton, loading && styles.disabled]} disabled={loading} onPress={onSubmit}>
        <Text style={styles.wideButtonText}>{loading ? "Submitting..." : "Submit payment"}</Text>
      </Pressable>
      <Text style={styles.notice}>Your payment will be verified by our team before your order is confirmed.</Text>
    </View>
  );
}

function TrackingScreen({ order, onDetails, onLive }) {
  const steps = [
    ["Order Placed", true],
    ["Payment Submitted", ["PAYMENT_SUBMITTED", "PAID_VERIFIED"].includes(order?.paymentStatus)],
    ["Payment Verified", order?.paymentStatus === "PAID_VERIFIED"],
    ["Preparing Your Order", ["KITCHEN_ACCEPTED", "PREPARING", "READY"].includes(order?.orderStatus)],
    ["Out for Delivery", ["OUT_FOR_DELIVERY", "DELIVERED"].includes(order?.orderStatus)],
    ["Delivered", order?.orderStatus === "DELIVERED"],
  ];

  return (
    <View>
      <AppHeader title="Order Tracking" onBack={() => null} />
      <View style={styles.trackingCard}>
        <Text style={styles.menuDesc}>Order Number</Text>
        <Text style={styles.referenceText}>{order?.orderNumber || "No active order"}</Text>
        <Text style={styles.menuDesc}>{order?.createdAt ? `Placed on ${new Date(order.createdAt).toLocaleString()}` : ""}</Text>
        <View style={styles.timeline}>
          {steps.map(([label, done]) => (
            <View key={label} style={styles.timelineRow}>
              <View style={[styles.timelineDot, done && styles.timelineDotDone]} />
              <Text style={[styles.timelineText, done && styles.timelineTextDone]}>{label}</Text>
            </View>
          ))}
        </View>
      </View>
      <Pressable style={styles.wideButton} onPress={onDetails}>
        <Text style={styles.wideButtonText}>View order details</Text>
      </Pressable>
      <Pressable style={styles.outlineGoldButton} onPress={onLive}>
        <Text style={styles.outlineGoldText}>View live tracking</Text>
      </Pressable>
    </View>
  );
}

function LiveTrackingScreen({ order, riderLocation }) {
  const mapRef = useRef(null);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [locationStatus, setLocationStatus] = useState("loading");
  const [locationMessage, setLocationMessage] = useState("Finding your live position...");
  const hasRiderLocation = Boolean(riderLocation?.latitude && riderLocation?.longitude);
  const orderDeliveryCoordinate =
    order?.deliveryLatitude && order?.deliveryLongitude
      ? {
          latitude: Number(order.deliveryLatitude),
          longitude: Number(order.deliveryLongitude),
        }
      : null;
  const customerCoordinate = currentLocation || orderDeliveryCoordinate;
  const riderCoordinate = hasRiderLocation
    ? {
        latitude: Number(riderLocation.latitude),
        longitude: Number(riderLocation.longitude),
      }
    : null;
  const mapCoordinates = [H9_PICKUP_LOCATION, customerCoordinate, riderCoordinate].filter(Boolean);
  const deliveryPinText = customerCoordinate
    ? `${customerCoordinate.latitude.toFixed(5)}, ${customerCoordinate.longitude.toFixed(5)}`
    : "Waiting for permission";
  const riderPinText = riderCoordinate
    ? `${riderCoordinate.latitude.toFixed(5)}, ${riderCoordinate.longitude.toFixed(5)}`
    : "Shown during active delivery";

  useEffect(() => {
    let subscription;
    let cancelled = false;

    async function startLiveLocation() {
      setLocationStatus("loading");
      setLocationMessage("Finding your live position...");

      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (cancelled) return;

        if (permission.status !== "granted") {
          setLocationStatus("denied");
          setLocationMessage("Allow location permission to show your live pin on the map.");
          return;
        }

        const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        if (cancelled) return;

        setCurrentLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setLocationStatus("ready");
        setLocationMessage("Live location active");

        const watcher = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            distanceInterval: 10,
            timeInterval: 8000,
          },
          (nextPosition) => {
            setCurrentLocation({
              latitude: nextPosition.coords.latitude,
              longitude: nextPosition.coords.longitude,
            });
          }
        );

        if (cancelled) {
          watcher.remove();
          return;
        }

        subscription = watcher;
      } catch (error) {
        if (cancelled) return;
        setLocationStatus("error");
        setLocationMessage(error.message || "Could not load your live location.");
      }
    }

    startLiveLocation();

    return () => {
      cancelled = true;
      if (subscription) subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !mapCoordinates.length) return;

    const timer = setTimeout(() => {
      if (mapCoordinates.length === 1) {
        mapRef.current?.animateToRegion(
          {
            latitude: mapCoordinates[0].latitude,
            longitude: mapCoordinates[0].longitude,
            latitudeDelta: 0.012,
            longitudeDelta: 0.012,
          },
          650
        );
        return;
      }

      mapRef.current?.fitToCoordinates(mapCoordinates, {
        animated: true,
        edgePadding: { top: 110, right: 56, bottom: 210, left: 56 },
      });
    }, 500);

    return () => clearTimeout(timer);
  }, [
    customerCoordinate?.latitude,
    customerCoordinate?.longitude,
    riderCoordinate?.latitude,
    riderCoordinate?.longitude,
  ]);

  function openPickupDirections() {
    const coordinate = `${H9_PICKUP_LOCATION.latitude},${H9_PICKUP_LOCATION.longitude}`;
    const encodedLabel = encodeURIComponent("H9 Chicken Pickup");
    const url =
      Platform.OS === "ios"
        ? `http://maps.apple.com/?daddr=${coordinate}&q=${encodedLabel}`
        : Platform.OS === "android"
          ? `geo:${coordinate}?q=${coordinate}(${encodedLabel})`
          : `https://www.google.com/maps/search/?api=1&query=${coordinate}`;

    Linking.openURL(url).catch(() => {
      Alert.alert("Directions unavailable", "Your phone could not open maps right now.");
    });
  }

  return (
    <View>
      <AppHeader title="Map" subtitle="H9 pickup and live tracking" />
      <View style={styles.liveMapShell}>
        <MapView
          ref={mapRef}
          style={styles.realMap}
          customMapStyle={darkMapStyle}
          initialRegion={{
            latitude: H9_PICKUP_LOCATION.latitude,
            longitude: H9_PICKUP_LOCATION.longitude,
            latitudeDelta: 0.018,
            longitudeDelta: 0.018,
          }}
          showsBuildings
          showsCompass
          showsMyLocationButton
          showsScale
          showsUserLocation={locationStatus === "ready"}
        >
          <Marker
            coordinate={H9_PICKUP_LOCATION}
            description={H9_PICKUP_LOCATION.address}
            title={H9_PICKUP_LOCATION.title}
          >
            <View style={[styles.realMapMarker, styles.pickupMarker]}>
              <Text style={styles.realMapMarkerText}>H9</Text>
            </View>
          </Marker>

          {customerCoordinate ? (
            <Marker coordinate={customerCoordinate} title="You are here" description={deliveryPinText}>
              <View style={[styles.realMapMarker, styles.customerRealMarker]}>
                <Text style={styles.realMapMarkerText}>You</Text>
              </View>
            </Marker>
          ) : null}

          {riderCoordinate ? (
            <Marker coordinate={riderCoordinate} title="Your rider" description={riderPinText}>
              <View style={[styles.realMapMarker, styles.riderRealMarker]}>
                <Text style={styles.realMapMarkerText}>R</Text>
              </View>
            </Marker>
          ) : null}

          {customerCoordinate ? (
            <Polyline
              coordinates={riderCoordinate ? [H9_PICKUP_LOCATION, riderCoordinate, customerCoordinate] : [H9_PICKUP_LOCATION, customerCoordinate]}
              strokeColor={colors.gold}
              strokeWidth={4}
            />
          ) : null}
        </MapView>

        <View style={styles.mapTopCard}>
          <View>
            <Text style={styles.cardValue}>{hasRiderLocation ? "Your rider is on the way" : "H9 Chicken pickup point"}</Text>
            <Text style={styles.menuDesc}>
              {order?.orderNumber ? order.orderNumber : "Zoom in for the pickup location in Ahado, Hohoe."}
            </Text>
          </View>
          <Pressable style={styles.mapCallButton} onPress={openPickupDirections}>
            <Text style={styles.mapCallText}>Directions</Text>
          </Pressable>
        </View>

        <View style={styles.mapBottomSheet}>
          <View style={styles.paymentLine}>
            <View>
              <Text style={styles.menuDesc}>Map status</Text>
              <Text style={styles.mapStatusText}>
                {hasRiderLocation ? "Rider live" : locationStatus === "ready" ? "Your location live" : locationStatus}
              </Text>
            </View>
            <View>
              <Text style={styles.menuDesc}>Delivery</Text>
              <Text style={styles.cardValue}>{order?.orderStatus || "No active order"}</Text>
            </View>
          </View>

          {locationStatus !== "ready" ? <Text style={styles.mapNotice}>{locationMessage}</Text> : null}

          <View style={styles.mapInfoGrid}>
            <View style={styles.mapInfoBox}>
              <Text style={styles.menuDesc}>You</Text>
              <Text style={styles.mapInfoValue}>{deliveryPinText}</Text>
            </View>
            <View style={styles.mapInfoBox}>
              <Text style={styles.menuDesc}>H9 Pickup</Text>
              <Text style={styles.mapInfoValue}>{H9_PICKUP_LOCATION.address}</Text>
            </View>
          </View>

          <View style={[styles.mapInfoBox, styles.mapInfoBoxFull]}>
            <Text style={styles.menuDesc}>Rider</Text>
            <Text style={styles.mapInfoValue}>{riderPinText}</Text>
            {hasRiderLocation ? <Text style={styles.menuDesc}>Updated {new Date(riderLocation.updatedAt).toLocaleTimeString()}</Text> : null}
          </View>
        </View>
      </View>
    </View>
  );
}

function OrdersScreen({ orders, onTrack }) {
  const [tab, setTab] = useState("current");
  const historyStatuses = ["DELIVERED", "CANCELLED", "CANCELLED_BY_CUSTOMER"];
  const currentOrders = orders.filter((order) => !historyStatuses.includes(order.orderStatus));
  const historyOrders = orders.filter((order) => historyStatuses.includes(order.orderStatus));
  const visibleOrders = tab === "current" ? currentOrders : historyOrders;

  return (
    <View>
      <AppHeader title="My Orders" />
      <View style={styles.segment}>
        <Pressable style={[styles.segmentButton, tab === "current" && styles.segmentButtonActive]} onPress={() => setTab("current")}>
          <Text style={[styles.segmentText, tab === "current" && styles.segmentActive]}>Current</Text>
        </Pressable>
        <Pressable style={[styles.segmentButton, tab === "history" && styles.segmentButtonActive]} onPress={() => setTab("history")}>
          <Text style={[styles.segmentText, tab === "history" && styles.segmentActive]}>History</Text>
        </Pressable>
      </View>
      {!visibleOrders.length ? (
        <EmptyPanel
          title={tab === "current" ? "No current orders" : "No past orders yet"}
          text={tab === "current" ? "Live and active H9 orders will appear here." : "Delivered and cancelled orders will appear here."}
        />
      ) : null}
      {visibleOrders.map((order) => (
        <Pressable key={order.orderNumber} style={styles.historyCard} onPress={() => onTrack(order)}>
          <View>
            <Text style={styles.cardValue}>{order.orderNumber}</Text>
            <Text style={styles.menuDesc}>{order.orderStatus}</Text>
          </View>
          <View>
            <Text style={styles.goldText}>{compactCurrency(order.total)}</Text>
            <Text style={styles.viewText}>View</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

function ProfileScreen() {
  return (
    <View>
      <AppHeader title="Profile" />
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>M</Text>
        </View>
        <View>
          <Text style={styles.cardValue}>Michael Mensah</Text>
          <Text style={styles.menuDesc}>059 123 4567</Text>
          <Text style={styles.editPill}>Edit Profile</Text>
        </View>
      </View>
      {["Addresses", "Payment Methods", "My Orders", "Help & Support", "About H9 Chicken"].map((item) => (
        <View key={item} style={styles.profileRow}>
          <Text style={styles.cardValue}>{item}</Text>
          <Text style={styles.goldText}>&gt;</Text>
        </View>
      ))}
      <Text style={styles.logout}>Logout</Text>
    </View>
  );
}

function Summary({ subtotal, deliveryFee, total }) {
  return (
    <View style={styles.summary}>
      <Text style={styles.summaryTitle}>Order Summary</Text>
      <Line label="Subtotal" value={compactCurrency(subtotal)} />
      <Line label="Delivery Fee" value={compactCurrency(deliveryFee)} />
      <View style={styles.summaryTotal}>
        <Text style={styles.cardValue}>Total</Text>
        <Text style={styles.totalGold}>{compactCurrency(total)}</Text>
      </View>
    </View>
  );
}

function Line({ label, value }) {
  return (
    <View style={styles.paymentLine}>
      <Text style={styles.menuDesc}>{label}</Text>
      <Text style={styles.cardValue}>{value}</Text>
    </View>
  );
}

function SectionRow({ title, titleIcon, onViewAll }) {
  return (
    <View style={styles.sectionRow}>
      <View style={styles.sectionTitleWrap}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {titleIcon ? <View style={styles.sectionTitleIcon}>{titleIcon}</View> : null}
      </View>
      <Pressable onPress={onViewAll}>
        <Text style={styles.viewText}>View all</Text>
      </Pressable>
    </View>
  );
}

function LocationPinIcon() {
  return (
    <View style={styles.pinIcon}>
      <View style={styles.pinHead} />
      <View style={styles.pinPoint} />
    </View>
  );
}

function AnimatedLocationText() {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { duration: 900, toValue: 1, useNativeDriver: true }),
        Animated.timing(pulse, { duration: 900, toValue: 0, useNativeDriver: true }),
      ])
    );

    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.78, 1] });
  const translateX = pulse.interpolate({ inputRange: [0, 1], outputRange: [0, 3] });

  return (
    <Animated.Text style={[styles.headerTitleSmall, { opacity, transform: [{ translateX }] }]}>
      Ahado, Hohoe
    </Animated.Text>
  );
}

function FireIcon() {
  return (
    <View style={styles.fireIcon}>
      <View style={styles.fireOuter} />
      <View style={styles.fireInner} />
    </View>
  );
}

function BellIcon() {
  return (
    <View style={styles.bellIcon}>
      <View style={styles.bellDome} />
      <View style={styles.bellBase} />
      <View style={styles.bellClapper} />
    </View>
  );
}

function SearchIcon() {
  return (
    <View style={styles.searchIcon}>
      <View style={styles.searchCircle} />
      <View style={styles.searchHandle} />
    </View>
  );
}

function CartIcon() {
  return (
    <View style={styles.cartGlyph}>
      <View style={styles.cartHandle} />
      <View style={styles.cartBasket} />
      <View style={styles.cartWheels}>
        <View style={styles.cartWheel} />
        <View style={styles.cartWheel} />
      </View>
    </View>
  );
}

function CategoryIcon({ label }) {
  const lower = String(label).toLowerCase();
  if (lower.includes("combo")) return <Text style={styles.categoryIconText}>▰</Text>;
  if (lower.includes("rice")) return <Text style={styles.categoryIconText}>▱</Text>;
  if (lower.includes("side") || lower.includes("drink")) return <Text style={styles.categoryIconText}>▥</Text>;
  return <Text style={styles.categoryIconText}>H9</Text>;
}

function ViewSelector({ active, onChange }) {
  return (
    <View style={styles.viewSelector}>
      <Pressable style={[styles.viewSelectorButton, active === "grid" && styles.viewSelectorActive]} onPress={() => onChange("grid")}>
        <Text style={[styles.viewSelectorText, active === "grid" && styles.viewSelectorTextActive]}>▦</Text>
      </Pressable>
      <Pressable style={[styles.viewSelectorButton, active === "list" && styles.viewSelectorActive]} onPress={() => onChange("list")}>
        <Text style={[styles.viewSelectorText, active === "list" && styles.viewSelectorTextActive]}>☰</Text>
      </Pressable>
    </View>
  );
}

function ExtraRow({ active, label, price, onPress }) {
  return (
    <Pressable style={styles.extraRow} onPress={onPress}>
      <View style={[styles.checkbox, active && styles.checkboxActive]} />
      <Text style={styles.sizeText}>{label}</Text>
      <Text style={styles.goldText}>{price}</Text>
    </Pressable>
  );
}

function ChoiceCard({ active, title, text, onPress }) {
  return (
    <Pressable style={[styles.choiceCard, active && styles.choiceCardActive]} onPress={onPress}>
      <View style={[styles.checkbox, active && styles.checkboxActive]} />
      <View>
        <Text style={styles.cardValue}>{title}</Text>
        <Text style={styles.menuDesc}>{text}</Text>
      </View>
    </Pressable>
  );
}

function FormInput({ label, ...props }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput placeholderTextColor="#7b766d" style={styles.input} {...props} />
    </View>
  );
}

function Instruction({ number, text }) {
  return (
    <View style={styles.instruction}>
      <Text style={styles.instructionNumber}>{number}</Text>
      <Text style={styles.menuDesc}>{text}</Text>
    </View>
  );
}

function EmptyPanel({ title, text }) {
  return (
    <View style={styles.emptyPanel}>
      <Text style={styles.cardValue}>{title}</Text>
      <Text style={styles.menuDesc}>{text}</Text>
    </View>
  );
}

function NavIcon({ active, name }) {
  const tint = active ? colors.gold : colors.muted;

  if (name === "home") {
    return (
      <View style={styles.navGlyph}>
        <View style={[styles.navHomeRoof, { borderColor: tint }]} />
        <View style={[styles.navHomeBase, { borderColor: tint }]} />
      </View>
    );
  }

  if (name === "menu") {
    return (
      <View style={styles.navGridGlyph}>
        {[0, 1, 2, 3].map((item) => (
          <View key={item} style={[styles.navGridDot, { backgroundColor: tint }]} />
        ))}
      </View>
    );
  }

  if (name === "orders") {
    return (
      <View style={[styles.navOrderGlyph, { borderColor: tint }]}>
        <View style={[styles.navOrderLine, { backgroundColor: tint }]} />
        <View style={[styles.navOrderLine, { backgroundColor: tint }]} />
      </View>
    );
  }

  return (
    <View style={styles.navProfileGlyph}>
      <View style={[styles.navProfileHead, { borderColor: tint }]} />
      <View style={[styles.navProfileBody, { borderColor: tint }]} />
    </View>
  );
}

function BottomNav({ active, cartCount, onTab }) {
  const items = [
    ["home", "Home"],
    ["menu", "Menu"],
    ["orders", "Orders"],
    ["profile", "Profile"],
  ];

  return (
    <View style={styles.bottomNav}>
      {items.map(([key, label]) => {
        const selected = active === key || (active === "cart" && key === "menu");
        return (
          <Pressable key={key} style={styles.navItem} onPress={() => onTab(key)}>
            <NavIcon active={selected} name={key} />
            <Text style={[styles.navText, selected && styles.navTextActive]}>{label}</Text>
            {key === "menu" && cartCount ? <Text style={styles.navBadge}>{cartCount}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const colors = {
  black: "#050505",
  black2: "#0d0d0f",
  panel: "#151515",
  panel2: "#202020",
  gold: "#f5aa15",
  gold2: "#ffd169",
  white: "#fffaf0",
  muted: "#aaa39a",
  line: "rgba(255,255,255,0.12)",
  green: "#62d86b",
  red: "#ff3b30",
};

const darkMapStyle = [
  { elementType: "geometry", stylers: [{ color: "#121212" }] },
  { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#d8d2c7" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#050505" }] },
  { featureType: "administrative", elementType: "geometry", stylers: [{ color: "#2f2f2f" }] },
  { featureType: "landscape", elementType: "geometry", stylers: [{ color: "#0b0b0b" }] },
  { featureType: "poi", elementType: "geometry", stylers: [{ color: "#181818" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#102012" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#2a2a2a" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#111111" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#c1b8a7" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#5f430c" }] },
  { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#f5aa15" }] },
  { featureType: "transit", elementType: "geometry", stylers: [{ color: "#202020" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#06090f" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#6f7884" }] },
];

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.black },
  flex: { flex: 1 },
  content: { padding: 14, paddingBottom: 96 },
  splash: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.black, padding: 24 },
  splashLogo: { width: 280, height: 280, resizeMode: "contain" },
  tagline: { color: colors.gold, fontWeight: "900", letterSpacing: 1.6, marginTop: 18 },
  loadingTrack: { width: 120, height: 3, backgroundColor: colors.line, borderRadius: 999, marginTop: 190 },
  loadingFill: { width: "70%", height: "100%", backgroundColor: colors.gold, borderRadius: 999 },
  loadingText: { color: colors.gold, fontSize: 11, fontWeight: "900", marginTop: 12 },
  header: { minHeight: 54, flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  locationBlock: { flex: 1, flexDirection: "row", alignItems: "center", gap: 9 },
  headerSpacer: { flex: 1 },
  headerCenter: { flex: 1, alignItems: "center" },
  headerTitle: { color: colors.white, fontWeight: "900", fontSize: 17 },
  headerTitleSmall: { color: colors.white, fontSize: 12, fontWeight: "800" },
  goldSmall: { color: colors.gold, fontSize: 11, fontWeight: "900" },
  iconButton: { minWidth: 46, minHeight: 40, alignItems: "center", justifyContent: "center" },
  iconText: { color: colors.white, fontWeight: "900" },
  headerActions: { flex: 1, flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 8 },
  roundIconButton: { width: 39, height: 39, borderRadius: 20, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.line, backgroundColor: "rgba(255,255,255,0.04)" },
  cartBadge: { position: "absolute", top: 0, right: 0, minWidth: 18, height: 18, borderRadius: 9, overflow: "hidden", textAlign: "center", color: "#130b02", backgroundColor: colors.gold, fontSize: 11, fontWeight: "900" },
  notificationDot: { position: "absolute", top: -2, right: -2, minWidth: 17, height: 17, borderRadius: 9, overflow: "hidden", textAlign: "center", color: "#130b02", backgroundColor: colors.gold, fontSize: 10, fontWeight: "900" },
  pinIcon: { width: 22, height: 28, alignItems: "center", justifyContent: "flex-start" },
  pinHead: { width: 17, height: 17, borderRadius: 9, borderWidth: 3, borderColor: colors.gold },
  pinPoint: { width: 8, height: 8, marginTop: -2, backgroundColor: colors.gold, transform: [{ rotate: "45deg" }] },
  bellIcon: { width: 20, height: 22, alignItems: "center", justifyContent: "center" },
  bellDome: { width: 15, height: 14, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderWidth: 2, borderBottomWidth: 0, borderColor: colors.white },
  bellBase: { width: 19, height: 2, borderRadius: 2, backgroundColor: colors.white },
  bellClapper: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.white, marginTop: 2 },
  searchIcon: { width: 20, height: 20 },
  searchCircle: { width: 13, height: 13, borderRadius: 7, borderWidth: 2, borderColor: colors.white },
  searchHandle: { position: "absolute", width: 9, height: 2, borderRadius: 2, backgroundColor: colors.white, right: 1, bottom: 3, transform: [{ rotate: "45deg" }] },
  cartGlyph: { width: 22, height: 21, justifyContent: "flex-end" },
  cartHandle: { position: "absolute", top: 2, left: 0, width: 8, height: 2, borderRadius: 2, backgroundColor: colors.white, transform: [{ rotate: "20deg" }] },
  cartBasket: { width: 18, height: 11, marginLeft: 3, borderWidth: 2, borderTopWidth: 2, borderColor: colors.white, borderRadius: 3 },
  cartWheels: { flexDirection: "row", gap: 8, marginLeft: 6, marginTop: 2 },
  cartWheel: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.white },
  fireIcon: { width: 15, height: 17, alignItems: "center", justifyContent: "flex-end" },
  fireOuter: { position: "absolute", bottom: 0, width: 13, height: 16, borderTopLeftRadius: 10, borderTopRightRadius: 2, borderBottomLeftRadius: 8, borderBottomRightRadius: 8, backgroundColor: colors.gold, transform: [{ rotate: "12deg" }] },
  fireInner: { width: 6, height: 9, borderTopLeftRadius: 5, borderTopRightRadius: 1, borderBottomLeftRadius: 4, borderBottomRightRadius: 4, backgroundColor: colors.black, opacity: 0.35 },
  homeIntro: { marginTop: 2, marginBottom: 14 },
  greeting: { color: colors.gold, fontWeight: "900", marginBottom: 4 },
  homeTitle: { color: colors.white, fontSize: 27, lineHeight: 31, fontWeight: "900", letterSpacing: 0 },
  homeTitleGold: { color: colors.gold },
  specialCard: { flexDirection: "row", overflow: "hidden", borderRadius: 18, borderWidth: 1, borderColor: "rgba(245,170,21,0.48)", backgroundColor: colors.panel, minHeight: 190, marginBottom: 20 },
  specialCopy: { flex: 1, padding: 14, zIndex: 1 },
  specialTitle: { color: colors.white, fontSize: 20, fontWeight: "900", marginVertical: 5 },
  specialBulletRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  specialBullet: { color: colors.gold, fontSize: 13, lineHeight: 18 },
  specialLine: { color: colors.white, fontSize: 12, lineHeight: 18 },
  specialPrice: { alignSelf: "flex-start", color: "#130b02", backgroundColor: colors.gold, fontWeight: "900", fontSize: 22, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, overflow: "hidden", marginTop: 12 },
  specialImage: { position: "absolute", right: -4, bottom: -4, width: 185, height: 155, borderRadius: 18 },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4, marginBottom: 10 },
  sectionTitleWrap: { flexDirection: "row", alignItems: "center", gap: 6 },
  sectionTitle: { color: colors.white, fontWeight: "900", textTransform: "uppercase" },
  sectionTitleIcon: { width: 16, height: 18, alignItems: "center", justifyContent: "center" },
  viewText: { color: colors.gold, fontWeight: "900", fontSize: 12 },
  popularRow: { gap: 10, paddingBottom: 14 },
  popularCard: { width: 126, borderRadius: 15, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel, padding: 8 },
  popularImage: { width: "100%", height: 92, borderRadius: 12, resizeMode: "cover" },
  popularName: { color: colors.white, fontWeight: "900", marginTop: 7, fontSize: 12 },
  categoryGrid: { flexDirection: "row", gap: 10 },
  categoryTile: { flex: 1, alignItems: "center", borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel, paddingVertical: 13 },
  categoryIcon: { width: 43, height: 43, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(245,170,21,0.16)", borderWidth: 1, borderColor: "rgba(245,170,21,0.34)", marginBottom: 7 },
  categoryIconText: { color: colors.gold, fontSize: 15, fontWeight: "900" },
  categoryText: { color: colors.white, fontSize: 10, fontWeight: "900", textAlign: "center" },
  viewSelector: { flex: 1, maxWidth: 88, flexDirection: "row", borderRadius: 17, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.black2, padding: 3 },
  viewSelectorButton: { flex: 1, minHeight: 32, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  viewSelectorActive: { backgroundColor: colors.gold },
  viewSelectorText: { color: colors.white, fontSize: 16, fontWeight: "900" },
  viewSelectorTextActive: { color: "#130b02" },
  menuSearchBar: { minHeight: 50, borderRadius: 16, borderWidth: 1, borderColor: colors.gold, backgroundColor: colors.black2, paddingHorizontal: 13, flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 12 },
  menuSearchInput: { flex: 1, color: colors.white, fontWeight: "800" },
  searchClearButton: { borderRadius: 999, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 10, paddingVertical: 6 },
  searchClearText: { color: colors.gold, fontSize: 11, fontWeight: "900" },
  chipRow: { gap: 8, paddingBottom: 14 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.black2, paddingHorizontal: 13, paddingVertical: 9 },
  chipActive: { backgroundColor: colors.gold, borderColor: colors.gold },
  chipText: { color: colors.white, fontSize: 12, fontWeight: "800" },
  chipTextActive: { color: "#130b02" },
  menuTitle: { color: colors.gold, fontSize: 20, fontWeight: "900", textTransform: "uppercase", letterSpacing: 1.2, marginBottom: 8 },
  menuRow: { flexDirection: "row", alignItems: "center", gap: 10, borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 10 },
  menuPressArea: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  menuImage: { width: 82, height: 72, borderRadius: 10, resizeMode: "cover" },
  menuBody: { flex: 1 },
  menuGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  menuGridCard: { width: "48%", minHeight: 190, borderRadius: 15, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel, padding: 9 },
  menuGridImage: { width: "100%", height: 105, borderRadius: 12, resizeMode: "cover", marginBottom: 8 },
  menuName: { color: colors.white, fontWeight: "900" },
  menuDesc: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  menuDescCenter: { color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: "center" },
  goldText: { color: colors.gold, fontSize: 12, fontWeight: "900" },
  addCircle: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.gold },
  addCircleText: { color: "#130b02", fontWeight: "900", fontSize: 18 },
  detailHero: { width: "100%", height: 255, borderRadius: 18, resizeMode: "cover" },
  detailPanel: { marginTop: -14, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colors.black, paddingTop: 18 },
  detailTitle: { color: colors.white, fontSize: 25, fontWeight: "900", marginBottom: 8 },
  detailDesc: { color: colors.white, lineHeight: 21, marginBottom: 14 },
  detailSection: { color: colors.gold, fontWeight: "900", textTransform: "uppercase", marginTop: 12, marginBottom: 8 },
  sizeRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.black2, padding: 13, marginBottom: 8 },
  sizeRowActive: { borderColor: colors.gold },
  sizeText: { color: colors.white, fontWeight: "900" },
  rowCenter: { flexDirection: "row", alignItems: "center", gap: 10 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: colors.line },
  radioActive: { backgroundColor: colors.gold, borderColor: colors.gold },
  extraRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  checkbox: { width: 18, height: 18, borderRadius: 4, borderWidth: 1, borderColor: colors.line },
  checkboxActive: { backgroundColor: colors.gold, borderColor: colors.gold },
  addBar: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 14 },
  qtyStepper: { flexDirection: "row", alignItems: "center", gap: 16, borderRadius: 12, borderWidth: 1, borderColor: colors.gold, paddingHorizontal: 13, minHeight: 50 },
  stepText: { color: colors.gold, fontSize: 20, fontWeight: "900" },
  qtyText: { color: colors.white, fontWeight: "900" },
  addButton: { flex: 1, minHeight: 50, borderRadius: 12, backgroundColor: colors.gold, flexDirection: "row", alignItems: "center", justifyContent: "space-around" },
  addButtonText: { color: "#130b02", fontWeight: "900", textTransform: "uppercase", fontSize: 12 },
  cartRow: { flexDirection: "row", gap: 11, borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 12 },
  cartImage: { width: 74, height: 74, borderRadius: 10, resizeMode: "cover" },
  cartBody: { flex: 1 },
  cartName: { color: colors.white, fontWeight: "900" },
  cartQty: { alignItems: "flex-end", justifyContent: "space-between" },
  removeText: { color: colors.muted, fontSize: 11 },
  summary: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 14, marginTop: 14, gap: 8 },
  summaryTitle: { color: colors.white, fontWeight: "900", marginBottom: 4 },
  summaryTotal: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, marginTop: 4 },
  paymentLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 7 },
  cardValue: { color: colors.white, fontWeight: "900" },
  totalGold: { color: colors.gold, fontSize: 20, fontWeight: "900" },
  wideButton: { minHeight: 52, borderRadius: 12, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center", marginTop: 14 },
  wideButtonText: { color: "#130b02", fontWeight: "900", textTransform: "uppercase" },
  disabled: { opacity: 0.55 },
  choiceCard: { flexDirection: "row", gap: 12, alignItems: "center", borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.black2, padding: 13, marginBottom: 9 },
  choiceCardActive: { borderColor: colors.gold },
  field: { marginBottom: 10 },
  fieldLabel: { color: colors.white, fontSize: 12, fontWeight: "900", marginBottom: 7 },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel2, color: colors.white, paddingHorizontal: 12 },
  paymentPanel: { borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel, padding: 15, gap: 8 },
  paymentTitle: { color: colors.white, fontWeight: "900", fontSize: 18, textTransform: "uppercase", textAlign: "center" },
  instruction: { flexDirection: "row", alignItems: "center", gap: 9 },
  instructionNumber: { width: 20, height: 20, borderRadius: 10, overflow: "hidden", textAlign: "center", color: "#130b02", backgroundColor: colors.gold, fontWeight: "900", fontSize: 12 },
  referenceBox: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12, marginTop: 8 },
  referenceText: { color: colors.white, fontSize: 19, fontWeight: "900", marginTop: 4 },
  notice: { color: colors.muted, textAlign: "center", fontSize: 12, lineHeight: 18, marginTop: 12 },
  locationCard: { borderRadius: 14, borderWidth: 1, borderColor: colors.gold, backgroundColor: "rgba(245,170,21,0.08)", padding: 13, gap: 8, marginTop: 8, marginBottom: 10 },
  outlineGoldButton: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.gold, alignItems: "center", justifyContent: "center", marginTop: 10 },
  outlineGoldText: { color: colors.gold, fontWeight: "900", textTransform: "uppercase" },
  available: { color: colors.green, fontSize: 12, fontWeight: "900" },
  busy: { color: colors.red, fontSize: 12, fontWeight: "900" },
  trackingCard: { borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel, padding: 15 },
  timeline: { marginTop: 18, gap: 15 },
  timelineRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  timelineDot: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: colors.line },
  timelineDotDone: { backgroundColor: colors.green, borderColor: colors.green },
  timelineText: { color: colors.muted },
  timelineTextDone: { color: colors.white, fontWeight: "900" },
  liveMapShell: { height: 640, borderRadius: 24, overflow: "hidden", backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line },
  realMap: { ...StyleSheet.absoluteFillObject },
  mapTopCard: { position: "absolute", top: 14, left: 14, right: 14, zIndex: 5, flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12, borderRadius: 16, backgroundColor: "rgba(0,0,0,0.78)", padding: 12, borderWidth: 1, borderColor: colors.line },
  mapCallButton: { minWidth: 86, minHeight: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(245,170,21,0.18)", borderWidth: 1, borderColor: colors.gold },
  mapCallText: { color: colors.gold, fontWeight: "900", fontSize: 12 },
  routeLineOne: { position: "absolute", left: "23%", top: "32%", width: 150, height: 4, borderRadius: 4, backgroundColor: colors.gold, transform: [{ rotate: "-28deg" }] },
  routeLineTwo: { position: "absolute", right: "23%", top: "52%", width: 150, height: 4, borderRadius: 4, backgroundColor: colors.gold, transform: [{ rotate: "48deg" }] },
  mapMarker: { position: "absolute", width: 48, height: 48, borderRadius: 24, borderWidth: 3, borderColor: colors.gold, backgroundColor: "rgba(0,0,0,0.82)", alignItems: "center", justifyContent: "center" },
  restaurantMarker: { left: "12%", top: "25%" },
  riderMarker: { left: "42%", top: "42%" },
  customerMarker: { right: "12%", top: "63%" },
  mapMarkerText: { color: colors.gold, fontWeight: "900", fontSize: 12 },
  mapText: { color: colors.gold, fontWeight: "900", textAlign: "center" },
  mapSubText: { color: colors.white, fontSize: 12, textAlign: "center", marginTop: 8 },
  realMapMarker: { minWidth: 45, height: 45, borderRadius: 23, borderWidth: 3, alignItems: "center", justifyContent: "center", paddingHorizontal: 8, shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
  pickupMarker: { backgroundColor: colors.black, borderColor: colors.gold },
  customerRealMarker: { backgroundColor: "#1e6cff", borderColor: colors.white },
  riderRealMarker: { backgroundColor: colors.gold, borderColor: colors.black },
  realMapMarkerText: { color: colors.white, fontSize: 11, fontWeight: "900" },
  mapBottomSheet: { position: "absolute", left: 14, right: 14, bottom: 14, zIndex: 5, borderRadius: 18, backgroundColor: "rgba(0,0,0,0.82)", padding: 14, borderWidth: 1, borderColor: colors.line },
  mapStatusText: { color: colors.green, fontSize: 17, fontWeight: "900", textTransform: "uppercase" },
  mapNotice: { color: colors.gold2, fontSize: 12, lineHeight: 18, marginTop: 10 },
  mapInfoGrid: { flexDirection: "row", gap: 10, marginTop: 12 },
  mapInfoBox: { flex: 1, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.06)", borderWidth: 1, borderColor: colors.line, padding: 10 },
  mapInfoBoxFull: { flex: 0, marginTop: 10 },
  mapInfoValue: { color: colors.white, fontSize: 11, fontWeight: "900", marginTop: 4 },
  segment: { flexDirection: "row", borderRadius: 12, borderWidth: 1, borderColor: colors.line, marginBottom: 12, padding: 3 },
  segmentButton: { flex: 1, borderRadius: 9 },
  segmentButtonActive: { backgroundColor: "rgba(245,170,21,0.14)" },
  segmentText: { color: colors.white, textAlign: "center", paddingVertical: 10, fontWeight: "900" },
  segmentActive: { color: colors.gold },
  historyCard: { flexDirection: "row", justifyContent: "space-between", borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel, padding: 13, marginBottom: 10 },
  profileCard: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 12 },
  avatar: { width: 62, height: 62, borderRadius: 31, alignItems: "center", justifyContent: "center", backgroundColor: colors.white },
  avatarText: { color: colors.black, fontSize: 24, fontWeight: "900" },
  editPill: { alignSelf: "flex-start", color: colors.gold, borderWidth: 1, borderColor: colors.gold, borderRadius: 999, overflow: "hidden", paddingHorizontal: 9, paddingVertical: 3, marginTop: 5, fontSize: 11 },
  profileRow: { flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 16 },
  logout: { color: colors.red, fontWeight: "900", marginTop: 20 },
  emptyPanel: { borderRadius: 16, borderWidth: 1, borderStyle: "dashed", borderColor: colors.line, padding: 20, alignItems: "center", marginVertical: 12 },
  bottomNav: { position: "absolute", left: 12, right: 12, bottom: 12, flexDirection: "row", borderRadius: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: "rgba(5,5,5,0.96)", padding: 8 },
  navItem: { flex: 1, alignItems: "center", justifyContent: "center", minHeight: 52, gap: 4 },
  navGlyph: { width: 22, height: 20, alignItems: "center", justifyContent: "flex-end" },
  navHomeRoof: { width: 14, height: 14, borderLeftWidth: 2, borderTopWidth: 2, transform: [{ rotate: "45deg" }], marginBottom: -8 },
  navHomeBase: { width: 15, height: 11, borderWidth: 2, borderTopWidth: 0, borderRadius: 2 },
  navGridGlyph: { width: 20, height: 20, flexDirection: "row", flexWrap: "wrap", gap: 4, alignContent: "center", justifyContent: "center" },
  navGridDot: { width: 7, height: 7, borderRadius: 2 },
  navOrderGlyph: { width: 18, height: 20, borderWidth: 2, borderRadius: 3, paddingHorizontal: 3, paddingTop: 4, gap: 3 },
  navOrderLine: { height: 2, borderRadius: 2 },
  navProfileGlyph: { width: 22, height: 20, alignItems: "center", justifyContent: "flex-end" },
  navProfileHead: { width: 9, height: 9, borderRadius: 5, borderWidth: 2, marginBottom: 2 },
  navProfileBody: { width: 17, height: 8, borderTopLeftRadius: 9, borderTopRightRadius: 9, borderWidth: 2, borderBottomWidth: 0 },
  navText: { color: colors.muted, fontSize: 11, fontWeight: "900" },
  navTextActive: { color: colors.gold },
  navBadge: { position: "absolute", top: 0, right: 12, minWidth: 17, height: 17, borderRadius: 9, overflow: "hidden", textAlign: "center", color: "#130b02", backgroundColor: colors.gold, fontSize: 10, fontWeight: "900" },
});
