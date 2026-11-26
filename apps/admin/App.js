import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const logoImage = require("./assets/h9-logo.png");
const adminFoodImage = require("./assets/h9-admin-food.png");
const menuFoodImage = require("./assets/h9-food-card.png");

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || "http://127.0.0.1:4000";
const roles = ["FINANCIAL_ACCOUNTANT", "KITCHEN_CREW", "RIDER"];

const roleLabels = {
  FINANCIAL_ACCOUNTANT: "Financial Accountant",
  KITCHEN_CREW: "Kitchen Crew",
  RIDER: "Rider",
};

export default function App() {
  const [token, setToken] = useState("");
  const [admin, setAdmin] = useState(null);
  const [workers, setWorkers] = useState([]);
  const [menuCategories, setMenuCategories] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [activeSection, setActiveSection] = useState("dashboard");
  const [loading, setLoading] = useState(false);
  const [login, setLogin] = useState({ username: "admin", password: "" });
  const [workerForm, setWorkerForm] = useState({
    fullName: "",
    phone: "",
    role: "KITCHEN_CREW",
    password: "H9Worker!2026",
  });
  const [categoryForm, setCategoryForm] = useState({ name: "", sortOrder: "" });
  const [itemForm, setItemForm] = useState({
    name: "",
    description: "",
    categoryId: "signature-chicken",
    price: "",
    imageUrl: "",
  });

  const activeWorkers = useMemo(() => workers.filter((worker) => worker.active).length, [workers]);
  const paidOrders = useMemo(() => orders.filter((order) => order.paymentStatus === "PAID_VERIFIED"), [orders]);
  const totalSales = useMemo(() => paidOrders.reduce((sum, order) => sum + Number(order.total || 0), 0), [paidOrders]);
  const pendingPayments = useMemo(() => orders.filter((order) => order.orderStatus === "AWAITING_PAYMENT_VERIFICATION").length, [orders]);
  const outForDelivery = useMemo(() => orders.filter((order) => order.orderStatus === "OUT_FOR_DELIVERY").length, [orders]);

  async function request(path, options = {}) {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method || "GET",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    if (response.status === 204) return null;

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data?.error?.message || "Request failed");
    }

    return data;
  }

  async function loginAdmin() {
    setLoading(true);
    try {
      const data = await request("/admin/auth/login", {
        method: "POST",
        body: login,
      });
      setToken(data.token);
      setAdmin(data.admin);
      Alert.alert("Admin signed in", `Welcome, ${data.admin.name}.`);
    } catch (error) {
      Alert.alert("Login failed", error.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadWorkers(authToken = token) {
    if (!authToken) return;
    try {
      const response = await fetch(`${API_BASE_URL}/admin/workers`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.message || "Could not load workers");
      setWorkers(data.workers);
    } catch (error) {
      Alert.alert("Workers unavailable", error.message);
    }
  }

  async function loadMenu(authToken = token) {
    if (!authToken) return;
    try {
      const [categoryResponse, itemResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/admin/menu/categories`, {
          headers: { Authorization: `Bearer ${authToken}` },
        }),
        fetch(`${API_BASE_URL}/admin/menu/items`, {
          headers: { Authorization: `Bearer ${authToken}` },
        }),
      ]);
      const categoryData = await categoryResponse.json();
      const itemData = await itemResponse.json();
      if (!categoryResponse.ok) throw new Error(categoryData?.error?.message || "Could not load categories");
      if (!itemResponse.ok) throw new Error(itemData?.error?.message || "Could not load menu items");

      setMenuCategories(categoryData.categories);
      setMenuItems(itemData.items);
      if (categoryData.categories.length) {
        setItemForm((current) => ({
          ...current,
          categoryId: categoryData.categories.find((item) => item.active !== false)?.id || categoryData.categories[0].id,
        }));
      }
    } catch (error) {
      Alert.alert("Menu unavailable", error.message);
    }
  }

  async function loadOrders(authToken = token) {
    if (!authToken) return;
    try {
      const response = await fetch(`${API_BASE_URL}/admin/orders`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.message || "Could not load orders");
      setOrders(data.orders);
    } catch (error) {
      Alert.alert("Orders unavailable", error.message);
    }
  }

  async function createWorker() {
    if (!workerForm.fullName.trim()) {
      Alert.alert("Worker name required", "Enter the employee's full name.");
      return;
    }

    setLoading(true);
    try {
      const data = await request("/admin/workers", {
        method: "POST",
        body: workerForm,
      });
      setWorkers((current) => [data.worker, ...current]);
      setWorkerForm({ fullName: "", phone: "", role: "KITCHEN_CREW", password: "H9Worker!2026" });
      Alert.alert("Worker created", `${data.worker.staffId}\nTemporary password: ${data.temporaryPassword}`);
    } catch (error) {
      Alert.alert("Could not create worker", error.message);
    } finally {
      setLoading(false);
    }
  }

  async function setWorkerActive(worker, active) {
    setLoading(true);
    try {
      const action = active ? "reactivate" : "disable";
      const data = await request(`/admin/workers/${worker.id}/${action}`, { method: "PATCH" });
      setWorkers((current) => current.map((item) => (item.id === worker.id ? data.worker : item)));
    } catch (error) {
      Alert.alert("Worker update failed", error.message);
    } finally {
      setLoading(false);
    }
  }

  async function resetWorkerPassword(worker) {
    const temporaryPassword = `H9Temp${Math.floor(100000 + Math.random() * 900000)}!`;
    setLoading(true);
    try {
      await request(`/admin/workers/${worker.id}/reset-password`, {
        method: "POST",
        body: { temporaryPassword },
      });
      Alert.alert("Password reset", `${worker.staffId}\nTemporary password: ${temporaryPassword}`);
      await loadWorkers();
    } catch (error) {
      Alert.alert("Password reset failed", error.message);
    } finally {
      setLoading(false);
    }
  }

  async function createCategory() {
    if (!categoryForm.name.trim()) {
      Alert.alert("Category name required", "Enter the category name.");
      return;
    }

    setLoading(true);
    try {
      const data = await request("/admin/menu/categories", {
        method: "POST",
        body: {
          name: categoryForm.name,
          sortOrder: categoryForm.sortOrder ? Number(categoryForm.sortOrder) : undefined,
        },
      });
      setMenuCategories((current) => [...current, data.category].sort((left, right) => Number(left.sortOrder || 0) - Number(right.sortOrder || 0)));
      setCategoryForm({ name: "", sortOrder: "" });
      Alert.alert("Category created", data.category.name);
    } catch (error) {
      Alert.alert("Could not create category", error.message);
    } finally {
      setLoading(false);
    }
  }

  async function createMenuItem() {
    if (!itemForm.name.trim() || !itemForm.categoryId || !itemForm.price) {
      Alert.alert("Menu item incomplete", "Name, category, and price are required.");
      return;
    }

    setLoading(true);
    try {
      const data = await request("/admin/menu/items", {
        method: "POST",
        body: {
          ...itemForm,
          price: Number(itemForm.price),
          imageUrl: itemForm.imageUrl || null,
        },
      });
      setMenuItems((current) => [data.item, ...current]);
      setItemForm({ name: "", description: "", categoryId: itemForm.categoryId, price: "", imageUrl: "" });
      Alert.alert("Menu item added", `${data.item.name} - GHC ${data.item.price}`);
    } catch (error) {
      Alert.alert("Could not add menu item", error.message);
    } finally {
      setLoading(false);
    }
  }

  async function updateMenuItem(item, patch) {
    setLoading(true);
    try {
      const data = await request(`/admin/menu/items/${item.id}`, {
        method: "PATCH",
        body: patch,
      });
      setMenuItems((current) => current.map((entry) => (entry.id === item.id ? data.item : entry)));
    } catch (error) {
      Alert.alert("Menu update failed", error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (token) {
      loadWorkers(token);
      loadMenu(token);
      loadOrders(token);
    }
  }, [token]);

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Image source={logoImage} style={styles.logo} />
            <View style={styles.headerCopy}>
              <Text style={styles.eyebrow}>Private admin app</Text>
              <Text style={styles.title}>H9 Admin</Text>
            </View>
          </View>

          {!token ? (
            <View style={styles.panel}>
              <Text style={styles.sectionTitle}>Sign in</Text>
              <Text style={styles.copy}>Only authorized administrators can create and manage worker accounts.</Text>
              <Image source={adminFoodImage} style={styles.loginFood} />
              <Field label="Username or email" value={login.username} onChangeText={(username) => setLogin({ ...login, username })} />
              <Field
                label="Password"
                value={login.password}
                secureTextEntry
                onChangeText={(password) => setLogin({ ...login, password })}
              />
              <Pressable style={[styles.primaryButton, loading && styles.disabled]} disabled={loading} onPress={loginAdmin}>
                <Text style={styles.primaryText}>{loading ? "Signing in..." : "Sign in as Admin"}</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={styles.stats}>
                <Stat label="Admin" value={admin?.username || "admin"} />
                <Stat label="Sales" value={`GHC ${totalSales.toFixed(0)}`} />
                <Stat label="Orders" value={String(orders.length)} />
              </View>

              <AdminNav active={activeSection} onChange={setActiveSection} />

              {activeSection === "dashboard" && (
                <>
                  <View style={styles.stats}>
                    <Stat label="Pending Pay" value={String(pendingPayments)} />
                    <Stat label="In Delivery" value={String(outForDelivery)} />
                    <Stat label="Workers" value={String(activeWorkers)} />
                  </View>

                  <View style={styles.panel}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.sectionTitle}>Recent orders</Text>
                      <Pressable style={styles.ghostButton} onPress={() => loadOrders()}>
                        <Text style={styles.ghostText}>Refresh</Text>
                      </Pressable>
                    </View>
                    {orders.slice(0, 5).map((order) => (
                      <OrderCard key={order.orderNumber} order={order} />
                    ))}
                    {!orders.length ? <Text style={styles.copy}>Orders will appear here as customers checkout.</Text> : null}
                  </View>

                  <View style={styles.panel}>
                    <Text style={styles.sectionTitle}>Menu overview</Text>
                    <Text style={styles.copy}>{menuItems.length} menu items across {menuCategories.length} categories.</Text>
                    <Text style={styles.copy}>{menuItems.filter((item) => item.available).length} items currently available to customers.</Text>
                  </View>
                </>
              )}

              {activeSection === "workers" && (
                <>
              <View style={styles.panel}>
                <Text style={styles.sectionTitle}>Create worker account</Text>
                <Text style={styles.copy}>
                  The backend generates the correct H9 Staff ID prefix from the selected database role.
                </Text>
                <Field
                  label="Full name"
                  value={workerForm.fullName}
                  onChangeText={(fullName) => setWorkerForm({ ...workerForm, fullName })}
                  placeholder="Kitchen staff name"
                />
                <Field
                  label="Phone"
                  value={workerForm.phone}
                  onChangeText={(phone) => setWorkerForm({ ...workerForm, phone })}
                  keyboardType="phone-pad"
                  placeholder="024..."
                />
                <Text style={styles.label}>Role</Text>
                <View style={styles.roleGrid}>
                  {roles.map((role) => (
                    <Pressable
                      key={role}
                      style={[styles.roleChoice, workerForm.role === role && styles.roleChoiceActive]}
                      onPress={() => setWorkerForm({ ...workerForm, role })}
                    >
                      <Text style={[styles.roleText, workerForm.role === role && styles.roleTextActive]}>{roleLabels[role]}</Text>
                    </Pressable>
                  ))}
                </View>
                <Field
                  label="Temporary password"
                  value={workerForm.password}
                  onChangeText={(password) => setWorkerForm({ ...workerForm, password })}
                />
                <Pressable style={[styles.primaryButton, loading && styles.disabled]} disabled={loading} onPress={createWorker}>
                  <Text style={styles.primaryText}>Create worker credentials</Text>
                </Pressable>
              </View>

              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Workers</Text>
                <Pressable style={styles.ghostButton} onPress={() => loadWorkers()}>
                  <Text style={styles.ghostText}>Refresh</Text>
                </Pressable>
              </View>

              {workers.map((worker) => (
                <View key={worker.id} style={styles.workerCard}>
                  <View style={styles.rowBetween}>
                    <View style={styles.workerInfo}>
                      <Text style={styles.workerName}>{worker.fullName}</Text>
                      <Text style={styles.staffId}>{worker.staffId}</Text>
                    </View>
                    <Text style={[styles.badge, worker.active ? styles.badgeActive : styles.badgeInactive]}>
                      {worker.active ? "Active" : "Disabled"}
                    </Text>
                  </View>
                  <Text style={styles.copy}>{roleLabels[worker.role]}</Text>
                  <Text style={styles.copy}>{worker.phone || "No phone saved"}</Text>
                  <View style={styles.actions}>
                    <Pressable style={styles.actionButton} onPress={() => resetWorkerPassword(worker)}>
                      <Text style={styles.ghostText}>Reset password</Text>
                    </Pressable>
                    <Pressable style={styles.actionButton} onPress={() => setWorkerActive(worker, !worker.active)}>
                      <Text style={styles.ghostText}>{worker.active ? "Disable" : "Reactivate"}</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
                </>
              )}

              {activeSection === "orders" && (
                <>
                  <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Orders</Text>
                    <Pressable style={styles.ghostButton} onPress={() => loadOrders()}>
                      <Text style={styles.ghostText}>Refresh</Text>
                    </Pressable>
                  </View>
                  {orders.map((order) => (
                    <OrderCard key={order.orderNumber} order={order} />
                  ))}
                  {!orders.length ? <Text style={styles.copy}>No orders yet.</Text> : null}
                </>
              )}

              {activeSection === "menu" && (
                <>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Menu management</Text>
                <Pressable style={styles.ghostButton} onPress={() => loadMenu()}>
                  <Text style={styles.ghostText}>Refresh</Text>
                </Pressable>
              </View>

              <View style={styles.panel}>
                <Text style={styles.sectionTitle}>Create category</Text>
                <Field
                  label="Category name"
                  value={categoryForm.name}
                  onChangeText={(name) => setCategoryForm({ ...categoryForm, name })}
                  placeholder="Flavour Series"
                />
                <Field
                  label="Sort order"
                  value={categoryForm.sortOrder}
                  onChangeText={(sortOrder) => setCategoryForm({ ...categoryForm, sortOrder })}
                  keyboardType="numeric"
                  placeholder="8"
                />
                <Pressable style={[styles.primaryButton, loading && styles.disabled]} disabled={loading} onPress={createCategory}>
                  <Text style={styles.primaryText}>Create category</Text>
                </Pressable>
              </View>

              <View style={styles.panel}>
                <Text style={styles.sectionTitle}>Add menu item</Text>
                <Field
                  label="Item name"
                  value={itemForm.name}
                  onChangeText={(name) => setItemForm({ ...itemForm, name })}
                  placeholder="Lemon Pepper Chicken"
                />
                <Field
                  label="Description"
                  value={itemForm.description}
                  onChangeText={(description) => setItemForm({ ...itemForm, description })}
                  placeholder="Fresh crispy chicken with H9 flavour"
                />
                <Text style={styles.label}>Category</Text>
                <View style={styles.roleGrid}>
                  {menuCategories.map((category) => (
                    <Pressable
                      key={category.id}
                      style={[styles.roleChoice, itemForm.categoryId === category.id && styles.roleChoiceActive]}
                      onPress={() => setItemForm({ ...itemForm, categoryId: category.id })}
                    >
                      <Text style={[styles.roleText, itemForm.categoryId === category.id && styles.roleTextActive]}>
                        {category.name}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Field
                  label="Price (GHC)"
                  value={itemForm.price}
                  onChangeText={(price) => setItemForm({ ...itemForm, price })}
                  keyboardType="numeric"
                  placeholder="50"
                />
                <Field
                  label="Image URL or asset path"
                  value={itemForm.imageUrl}
                  onChangeText={(imageUrl) => setItemForm({ ...itemForm, imageUrl })}
                  placeholder="Optional"
                />
                <Pressable style={[styles.primaryButton, loading && styles.disabled]} disabled={loading} onPress={createMenuItem}>
                  <Text style={styles.primaryText}>Add menu item</Text>
                </Pressable>
              </View>

              {menuCategories.map((category) => (
                <View key={category.id} style={styles.categorySection}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.sectionTitle}>{category.name}</Text>
                    <Text style={[styles.badge, category.active ? styles.badgeActive : styles.badgeInactive]}>
                      {category.active ? "Active" : "Hidden"}
                    </Text>
                  </View>
                  {menuItems.filter((item) => item.categoryId === category.id).map((item) => (
                    <View key={item.id} style={styles.menuCard}>
                      <Image source={menuFoodImage} style={styles.menuThumb} />
                      <View style={styles.rowBetween}>
                        <View style={styles.workerInfo}>
                          <Text style={styles.workerName}>{item.name}</Text>
                          <Text style={styles.copy}>{item.description || "No description saved"}</Text>
                        </View>
                        <Text style={[styles.badge, item.available ? styles.badgeActive : styles.badgeInactive]}>
                          {item.available ? "Available" : "Off"}
                        </Text>
                      </View>
                      <Text style={styles.staffId}>GHC {Number(item.price || 0).toFixed(2)}</Text>
                      <Field
                        label="Change price"
                        value={String(item.price)}
                        onChangeText={(price) => setMenuItems((current) => current.map((entry) => (entry.id === item.id ? { ...entry, price } : entry)))}
                        keyboardType="numeric"
                      />
                      <View style={styles.actions}>
                        <Pressable style={styles.actionButton} onPress={() => updateMenuItem(item, { price: Number(item.price) })}>
                          <Text style={styles.ghostText}>Save price</Text>
                        </Pressable>
                        <Pressable style={styles.actionButton} onPress={() => updateMenuItem(item, { available: !item.available })}>
                          <Text style={styles.ghostText}>{item.available ? "Mark unavailable" : "Mark available"}</Text>
                        </Pressable>
                      </View>
                    </View>
                  ))}
                </View>
              ))}
                </>
              )}

              {activeSection === "settings" && (
                <View style={styles.panel}>
                  <Text style={styles.sectionTitle}>Settings</Text>
                  <Text style={styles.copy}>Restaurant information, delivery settings, payment settings, notification settings, and backup controls will continue here after the workflow test pass.</Text>
                  <Pressable style={styles.actionButton} onPress={() => { setToken(""); setAdmin(null); }}>
                    <Text style={styles.dangerText}>Logout</Text>
                  </Pressable>
                </View>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ label, ...inputProps }) {
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <TextInput placeholderTextColor="#8f897f" style={styles.input} {...inputProps} />
    </View>
  );
}

function Stat({ label, value }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function AdminNav({ active, onChange }) {
  const items = ["dashboard", "orders", "menu", "workers", "settings"];

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.adminNav}>
      {items.map((item) => (
        <Pressable key={item} style={[styles.navPill, active === item && styles.navPillActive]} onPress={() => onChange(item)}>
          <Text style={[styles.navPillText, active === item && styles.navPillTextActive]}>{item}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function OrderCard({ order }) {
  return (
    <View style={styles.orderCard}>
      <View style={styles.rowBetween}>
        <View style={styles.workerInfo}>
          <Text style={styles.workerName}>{order.orderNumber}</Text>
          <Text style={styles.copy}>{order.customer?.name || "Customer"} - {order.customer?.phone || ""}</Text>
        </View>
        <Text style={styles.staffId}>GHC {Number(order.total || 0).toFixed(2)}</Text>
      </View>
      <Text style={styles.copy}>{order.items?.map((item) => `${item.qty} x ${item.nameSnapshot}`).join(", ")}</Text>
      <View style={styles.actions}>
        <Text style={[styles.badge, styles.badgeGold]}>{order.paymentStatus}</Text>
        <Text style={[styles.badge, order.orderStatus === "DELIVERED" ? styles.badgeActive : styles.badgeInactive]}>
          {order.orderStatus}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  screen: {
    flex: 1,
    backgroundColor: "#0b0b0d",
  },
  content: {
    padding: 16,
    paddingBottom: 44,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 20,
  },
  logo: {
    width: 86,
    height: 86,
    resizeMode: "contain",
  },
  headerCopy: {
    flex: 1,
  },
  eyebrow: {
    color: "#f3d98f",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.3,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  title: {
    color: "#fffaf0",
    fontSize: 30,
    fontWeight: "900",
  },
  sectionTitle: {
    color: "#fffaf0",
    fontSize: 22,
    fontWeight: "900",
  },
  copy: {
    color: "#b9b3a7",
    lineHeight: 21,
  },
  panel: {
    gap: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,250,240,0.12)",
    backgroundColor: "#171719",
    padding: 16,
    marginBottom: 18,
  },
  loginFood: {
    width: "100%",
    height: 185,
    resizeMode: "cover",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(213,163,57,0.28)",
  },
  label: {
    color: "rgba(255,250,240,0.84)",
    fontWeight: "900",
    marginBottom: 8,
  },
  input: {
    minHeight: 48,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "rgba(255,250,240,0.12)",
    color: "#fffaf0",
    backgroundColor: "rgba(255,250,240,0.07)",
    paddingHorizontal: 14,
  },
  primaryButton: {
    minHeight: 50,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ff7a1a",
  },
  primaryText: {
    color: "#160d03",
    fontWeight: "900",
  },
  disabled: {
    opacity: 0.55,
  },
  stats: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 18,
  },
  adminNav: {
    gap: 8,
    paddingBottom: 16,
  },
  navPill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,250,240,0.12)",
    backgroundColor: "rgba(255,250,240,0.06)",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  navPillActive: {
    backgroundColor: "#f5aa15",
    borderColor: "#f5aa15",
  },
  navPillText: {
    color: "#fffaf0",
    fontWeight: "900",
    textTransform: "capitalize",
  },
  navPillTextActive: {
    color: "#160d03",
  },
  stat: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,250,240,0.12)",
    backgroundColor: "rgba(255,250,240,0.06)",
    padding: 12,
  },
  statValue: {
    color: "#f3d98f",
    fontWeight: "900",
    marginBottom: 4,
  },
  statLabel: {
    color: "#b9b3a7",
    fontSize: 12,
    fontWeight: "800",
  },
  roleGrid: {
    gap: 8,
  },
  roleChoice: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,250,240,0.12)",
    padding: 13,
    backgroundColor: "rgba(255,250,240,0.06)",
  },
  roleChoiceActive: {
    borderColor: "rgba(213,163,57,0.72)",
    backgroundColor: "rgba(213,163,57,0.16)",
  },
  roleText: {
    color: "#fffaf0",
    fontWeight: "900",
  },
  roleTextActive: {
    color: "#f3d98f",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  ghostButton: {
    minHeight: 42,
    borderRadius: 21,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,250,240,0.12)",
    backgroundColor: "rgba(255,250,240,0.08)",
  },
  ghostText: {
    color: "#fffaf0",
    fontWeight: "900",
  },
  workerCard: {
    gap: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,250,240,0.12)",
    backgroundColor: "#171719",
    padding: 14,
    marginBottom: 12,
  },
  categorySection: {
    gap: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(213,163,57,0.25)",
    backgroundColor: "rgba(213,163,57,0.06)",
    padding: 14,
    marginBottom: 16,
  },
  menuCard: {
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,250,240,0.12)",
    backgroundColor: "#171719",
    padding: 13,
  },
  menuThumb: {
    width: "100%",
    height: 118,
    borderRadius: 13,
    resizeMode: "cover",
    marginBottom: 4,
  },
  orderCard: {
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,250,240,0.12)",
    backgroundColor: "rgba(255,250,240,0.05)",
    padding: 13,
    marginBottom: 10,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  workerInfo: {
    flex: 1,
  },
  workerName: {
    color: "#fffaf0",
    fontSize: 16,
    fontWeight: "900",
  },
  staffId: {
    color: "#f3d98f",
    fontWeight: "900",
    marginTop: 3,
  },
  badge: {
    alignSelf: "flex-start",
    borderRadius: 999,
    overflow: "hidden",
    paddingVertical: 6,
    paddingHorizontal: 10,
    color: "#130b02",
    fontSize: 11,
    fontWeight: "900",
  },
  badgeActive: {
    backgroundColor: "#93e6a0",
  },
  badgeInactive: {
    backgroundColor: "#ff9c9c",
  },
  badgeGold: {
    backgroundColor: "#f3d98f",
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 6,
  },
  actionButton: {
    minHeight: 40,
    borderRadius: 20,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,250,240,0.12)",
    backgroundColor: "rgba(255,250,240,0.08)",
  },
  dangerText: {
    color: "#ff5a4f",
    fontWeight: "900",
  },
});
