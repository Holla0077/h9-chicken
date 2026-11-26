import { useEffect, useState } from "react";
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
import * as Location from "expo-location";

const logoImage = require("./assets/h9-logo.png");
const workerFoodImage = require("./assets/h9-worker-food.png");
const mapImage = require("./assets/h9-map-dark.png");

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || "http://127.0.0.1:4000";

const roleLabels = {
  FINANCIAL_ACCOUNTANT: "Financial Accountant",
  KITCHEN_CREW: "Kitchen Crew",
  RIDER: "Rider",
};

const roleAccent = {
  FINANCIAL_ACCOUNTANT: "#4b8f2b",
  KITCHEN_CREW: "#155a9c",
  RIDER: "#6d2c88",
};

export default function App() {
  const [screen, setScreen] = useState("intro");
  const [loading, setLoading] = useState(false);
  const [token, setToken] = useState("");
  const [worker, setWorker] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [credentials, setCredentials] = useState({
    staffId: "H9FA-0541482241",
    password: "H9Reset!2026",
  });

  async function loginWorker() {
    if (!credentials.staffId.trim() || !credentials.password.trim()) {
      Alert.alert("Missing credentials", "Enter your Staff ID and password.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/workers/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          staffId: credentials.staffId.trim(),
          password: credentials.password,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error?.message || "Worker login failed");
      }

      setToken(data.token);
      setWorker(data.worker);
      setDashboard(data.dashboard);
      setScreen("detected");
    } catch (error) {
      Alert.alert("Login failed", error.message);
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    setToken("");
    setWorker(null);
    setDashboard(null);
    setScreen("login");
  }

  useEffect(() => {
    if (screen !== "detected") return undefined;
    const timer = setTimeout(() => setScreen("dashboard"), 1300);
    return () => clearTimeout(timer);
  }, [screen]);

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.flex}>
        {screen === "intro" && <IntroScreen onContinue={() => setScreen("login")} />}
        {screen === "login" && (
          <LoginScreen
            credentials={credentials}
            loading={loading}
            onChange={setCredentials}
            onLogin={loginWorker}
          />
        )}
        {screen === "detected" && worker && <DetectedScreen worker={worker} />}
        {screen === "dashboard" && worker && dashboard && (
          <DashboardScreen dashboard={dashboard} token={token} worker={worker} onLogout={logout} />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function IntroScreen({ onContinue }) {
  return (
    <ScrollView contentContainerStyle={[styles.content, styles.centerContent]} showsVerticalScrollIndicator={false}>
      <Image source={logoImage} style={styles.heroLogo} />
      <Image source={workerFoodImage} style={styles.workerFoodHero} />
      <Text style={styles.bigTitle}>Workers App</Text>
      <Text style={styles.copyCenter}>One app for financial accountants, kitchen crew, and riders.</Text>
      <View style={styles.trustRow}>
        <Trust label="Secure" />
        <Trust label="Fast" />
        <Trust label="Reliable" />
      </View>
      <Pressable style={styles.primaryButton} onPress={onContinue}>
        <Text style={styles.primaryText}>Continue</Text>
      </Pressable>
    </ScrollView>
  );
}

function LoginScreen({ credentials, loading, onChange, onLogin }) {
  return (
    <ScrollView contentContainerStyle={[styles.content, styles.centerContent]} showsVerticalScrollIndicator={false}>
      <Image source={logoImage} style={styles.loginLogo} />
      <Text style={styles.sectionTitle}>Workers Login</Text>
      <Text style={styles.copyCenter}>Sign in to continue</Text>

      <View style={styles.loginPanel}>
        <Field
          label="Staff ID"
          value={credentials.staffId}
          autoCapitalize="characters"
          onChangeText={(staffId) => onChange({ ...credentials, staffId })}
        />
        <Field
          label="Password"
          value={credentials.password}
          secureTextEntry
          onChangeText={(password) => onChange({ ...credentials, password })}
        />
        <View style={styles.rowBetween}>
          <Text style={styles.smallCopy}>Remember me</Text>
          <Text style={styles.goldText}>Forgot Password?</Text>
        </View>
        <Pressable style={[styles.primaryButton, loading && styles.disabled]} disabled={loading} onPress={onLogin}>
          <Text style={styles.primaryText}>{loading ? "Checking..." : "Login"}</Text>
        </Pressable>
      </View>

      <Text style={styles.version}>v1.0.0</Text>
    </ScrollView>
  );
}

function DetectedScreen({ worker }) {
  const accent = roleAccent[worker.role] || colors.gold;

  return (
    <View style={[styles.content, styles.centerContent]}>
      <Image source={logoImage} style={styles.loginLogo} />
      <Text style={styles.sectionTitle}>Role Detected</Text>
      <View style={[styles.roleCircle, { borderColor: accent }]}>
        <Text style={styles.roleInitial}>{worker.fullName.slice(0, 1).toUpperCase()}</Text>
      </View>
      <Text style={styles.copyCenter}>Welcome Back!</Text>
      <Text style={styles.bigName}>{worker.fullName}</Text>
      <Text style={styles.staffId}>{worker.staffId}</Text>
      <View style={[styles.rolePill, { backgroundColor: accent }]}>
        <Text style={styles.rolePillText}>{roleLabels[worker.role]}</Text>
      </View>
      <Text style={styles.copyCenter}>Redirecting to your dashboard...</Text>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { backgroundColor: colors.gold }]} />
      </View>
    </View>
  );
}

function DashboardScreen({ dashboard, token, worker, onLogout }) {
  const [currentDashboard, setCurrentDashboard] = useState(dashboard);

  return (
    <View style={styles.flex}>
      <DashboardHeader worker={worker} onLogout={onLogout} />
      {worker.role === "FINANCIAL_ACCOUNTANT" && (
        <FinancialDashboard dashboard={currentDashboard} token={token} onDashboard={setCurrentDashboard} />
      )}
      {worker.role === "KITCHEN_CREW" && (
        <KitchenDashboard dashboard={currentDashboard} token={token} onDashboard={setCurrentDashboard} />
      )}
      {worker.role === "RIDER" && (
        <RiderDashboard dashboard={currentDashboard} token={token} onDashboard={setCurrentDashboard} />
      )}
    </View>
  );
}

function DashboardHeader({ worker, onLogout }) {
  return (
    <View style={styles.header}>
      <Pressable style={styles.menuButton} onPress={onLogout}>
        <Text style={styles.menuText}>Menu</Text>
      </Pressable>
      <View style={styles.headerTitle}>
        <Text style={styles.appName}>{roleLabels[worker.role]} Dashboard</Text>
        <Text style={styles.smallCopy}>{worker.staffId}</Text>
      </View>
      <View style={styles.bell}>
        <Text style={styles.bellText}>1</Text>
      </View>
    </View>
  );
}

function FinancialDashboard({ dashboard, token, onDashboard }) {
  async function updatePayment(payment, action) {
    try {
      const response = await fetch(`${API_BASE_URL}/workers/payments/${payment.id}/${action}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(action === "reject" ? { rejectionReason: "Payment not found" } : {}),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error?.message || "Payment update failed");
      }

      onDashboard(data.dashboard);
      Alert.alert(
        action === "verify" ? "Payment verified" : "Payment rejected",
        `${payment.orderNumber} has been updated.`
      );
    } catch (error) {
      Alert.alert("Payment update failed", error.message);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.dashboardContent} showsVerticalScrollIndicator={false}>
      <View style={styles.metricGrid}>
        {dashboard.metrics.map((metric) => (
          <Metric key={metric.label} {...metric} />
        ))}
      </View>
      <Text style={styles.listTitle}>Pending Payment Verification</Text>
      {!dashboard.queue.length ? (
        <View style={styles.orderCard}>
          <Text style={styles.cardTitle}>No pending payment submissions</Text>
          <Text style={styles.copy}>New customer MoMo confirmations will appear here automatically.</Text>
        </View>
      ) : null}
      {dashboard.queue.map((payment) => (
        <View key={payment.orderNumber} style={styles.orderCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>{payment.orderNumber}</Text>
            <Text style={styles.smallCopy}>{payment.submittedAt}</Text>
          </View>
          <Text style={styles.copy}>{payment.customerName}</Text>
          <Text style={styles.copy}>{payment.customerPhone}</Text>
          <View style={styles.divider} />
          <Text style={styles.copy}>Sender: {payment.senderName}</Text>
          <Text style={styles.copy}>MoMo: {payment.momoNumber}</Text>
          <Text style={styles.copy}>Reference: {payment.reference}</Text>
          {payment.items?.map((item) => (
            <Text key={`${payment.id}-${item.menuItemId}`} style={styles.copy}>
              {item.qty} x {item.nameSnapshot}
            </Text>
          ))}
          <Text style={styles.amount}>{payment.amount}</Text>
          <View style={styles.actionRow}>
            <OutlineAction label="Reject" onPress={() => updatePayment(payment, "reject")} />
            <SolidAction label="Verify & Mark Paid" onPress={() => updatePayment(payment, "verify")} />
          </View>
        </View>
      ))}
      <BottomTabs active="Dashboard" tabs={["Dashboard", "All Payments", "History", "Profile"]} />
    </ScrollView>
  );
}

function KitchenDashboard({ dashboard, token, onDashboard }) {
  const [selectedRider, setSelectedRider] = useState(dashboard.riders?.[0]?.staffId || "");
  const readyOrders = dashboard.orders.filter((order) => order.status === "READY" && order.orderType === "Delivery");
  const assignedOrders = dashboard.orders.filter((order) => order.status === "RIDER_ASSIGNED");
  const acceptedOrders = dashboard.orders.filter((order) => order.status === "RIDER_ACCEPTED");

  useEffect(() => {
    const stillAvailable = dashboard.riders?.some((rider) => rider.staffId === selectedRider && rider.available);
    if (!stillAvailable) {
      setSelectedRider(dashboard.riders?.find((rider) => rider.available)?.staffId || "");
    }
  }, [dashboard.riders, selectedRider]);

  function kitchenAction(order) {
    if (["PAYMENT_APPROVED", "RELEASED_TO_KITCHEN"].includes(order.status)) {
      return { label: "Accept Order", action: "accept" };
    }
    if (order.status === "KITCHEN_ACCEPTED") {
      return { label: "Start Preparing", action: "start-preparing" };
    }
    if (order.status === "PREPARING") {
      return { label: "Mark Ready", action: "mark-ready" };
    }
    return null;
  }

  async function updateKitchenOrder(order) {
    const next = kitchenAction(order);
    if (!next) return;

    try {
      const response = await fetch(`${API_BASE_URL}/workers/kitchen/orders/${order.orderNumber}/${next.action}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error?.message || "Kitchen update failed");
      }

      onDashboard(data.dashboard);
      Alert.alert("Kitchen updated", `${order.orderNumber} is now ${data.order.orderStatus}.`);
    } catch (error) {
      Alert.alert("Kitchen update failed", error.message);
    }
  }

  async function assignRider(order) {
    if (!selectedRider) {
      Alert.alert("Select rider", "Choose an available rider before assigning the order.");
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/workers/kitchen/orders/${order.orderNumber}/assign-rider`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ riderStaffId: selectedRider }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error?.message || "Rider assignment failed");
      }

      onDashboard(data.dashboard);
      Alert.alert("Rider assigned", `${data.rider.fullName || data.rider.name} is assigned to ${order.orderNumber}.`);
    } catch (error) {
      Alert.alert("Assignment failed", error.message);
    }
  }

  async function handoverOrder(order) {
    try {
      const response = await fetch(`${API_BASE_URL}/workers/kitchen/orders/${order.orderNumber}/handover`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error?.message || "Handover failed");
      }

      onDashboard(data.dashboard);
      Alert.alert("Handed over", `${order.orderNumber} has been handed over to the rider.`);
    } catch (error) {
      Alert.alert("Handover failed", error.message);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.dashboardContent} showsVerticalScrollIndicator={false}>
      <View style={styles.tabRow}>
        {dashboard.tabs.map((tab, index) => (
          <View key={tab.label} style={[styles.statusTab, index === 0 && styles.statusTabActive]}>
            <Text style={[styles.statusTabText, index === 0 && styles.statusTabTextActive]}>{tab.label}</Text>
            <Text style={styles.countBubble}>{tab.count}</Text>
          </View>
        ))}
      </View>

      {!dashboard.orders.length ? (
        <View style={styles.orderCard}>
          <Text style={styles.cardTitle}>No paid kitchen orders</Text>
          <Text style={styles.copy}>Only orders verified by Financial Accountant appear here.</Text>
        </View>
      ) : null}

      {dashboard.orders.map((order) => {
        const next = kitchenAction(order);
        return (
        <View key={order.orderNumber} style={styles.orderCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>{order.orderNumber}</Text>
            <Text style={styles.smallCopy}>{order.time}</Text>
          </View>
          <Text style={styles.copy}>{order.customerName} - {order.customerPhone}</Text>
          <Text style={styles.copy}>{order.orderType}: {order.deliveryAddress || "Pickup at restaurant"}</Text>
          {order.items.map((item) => (
            <Text key={item} style={styles.copy}>{item}</Text>
          ))}
          <Text style={styles.copy}>Status: {order.status}</Text>
          {order.assignedRiderStaffId ? (
            <Text style={styles.copy}>Rider: {order.assignedRiderName} ({order.assignedRiderStaffId})</Text>
          ) : null}
          <Text style={styles.available}>Payment verified</Text>
          <Text style={styles.amount}>{order.amount}</Text>
          <View style={styles.actionRow}>
            {next ? <SolidAction label={next.label} onPress={() => updateKitchenOrder(order)} /> : null}
            <OutlineAction label="View Details" onPress={() => Alert.alert(order.orderNumber, order.items.join("\n"))} />
          </View>
        </View>
      );
      })}

      <Text style={styles.listTitle}>Ready: Assign Rider</Text>
      <View style={styles.orderCard}>
        {!readyOrders.length ? <Text style={styles.copy}>No ready delivery orders waiting for a rider.</Text> : null}
        {readyOrders.map((order) => (
          <View key={`assign-${order.orderNumber}`} style={styles.assignmentBox}>
            <Text style={styles.cardTitle}>{order.orderNumber}</Text>
            <Text style={styles.copy}>{order.customerName} - {order.deliveryAddress}</Text>
            <Text style={styles.amount}>{order.amount}</Text>
            <SolidAction label="Assign Selected Rider" onPress={() => assignRider(order)} />
          </View>
        ))}
        {dashboard.riders.map((rider) => (
          <Pressable
            key={rider.staffId}
            style={[styles.riderRow, selectedRider === rider.staffId && styles.riderRowActive]}
            onPress={() => rider.available && setSelectedRider(rider.staffId)}
          >
            <View>
              <Text style={styles.cardTitle}>{rider.staffId}</Text>
              <Text style={styles.copy}>{rider.name}</Text>
            </View>
            <Text style={rider.available ? styles.available : styles.busy}>{rider.available ? "Available" : "Busy"}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.listTitle}>Rider Handover</Text>
      <View style={styles.orderCard}>
        {!assignedOrders.length && !acceptedOrders.length ? (
          <Text style={styles.copy}>Assigned rider orders will appear here for handover.</Text>
        ) : null}
        {assignedOrders.map((order) => (
          <View key={`waiting-${order.orderNumber}`} style={styles.assignmentBox}>
            <Text style={styles.cardTitle}>{order.orderNumber}</Text>
            <Text style={styles.copy}>Waiting for {order.assignedRiderName} to accept.</Text>
          </View>
        ))}
        {acceptedOrders.map((order) => (
          <View key={`handover-${order.orderNumber}`} style={styles.assignmentBox}>
            <Text style={styles.cardTitle}>{order.orderNumber}</Text>
            <Text style={styles.copy}>{order.assignedRiderName} has accepted. Confirm physical handover.</Text>
            <SolidAction label="Hand Over To Rider" onPress={() => handoverOrder(order)} />
          </View>
        ))}
      </View>
      <BottomTabs active="Orders" tabs={["Orders", "Preparing", "Ready", "History", "Profile"]} />
    </ScrollView>
  );
}

function RiderDashboard({ dashboard, token, onDashboard }) {
  const activeLocationAssignments = dashboard.assignments.filter((assignment) =>
    ["RIDER_ACCEPTED", "HANDOVER_TO_RIDER", "OUT_FOR_DELIVERY"].includes(assignment.status)
  );

  function riderAction(assignment) {
    if (assignment.status === "RIDER_ASSIGNED") {
      return { label: "Accept Delivery", action: "accept" };
    }
    if (assignment.status === "HANDOVER_TO_RIDER") {
      return { label: "Start Delivery", action: "start-delivery" };
    }
    if (assignment.status === "OUT_FOR_DELIVERY") {
      return { label: "Mark Delivered", action: "mark-delivered" };
    }
    return null;
  }

  async function getPreciseLocation() {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== "granted") {
      Alert.alert(
        "Precise location required",
        "You must allow precise location while handling an active H9 delivery."
      );
      return null;
    }

    return Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  }

  async function publishRiderLocation(orderNumber, position) {
    const currentPosition = position || (await getPreciseLocation());
    if (!currentPosition) return false;

    const response = await fetch(`${API_BASE_URL}/workers/rider/orders/${orderNumber}/location`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        latitude: currentPosition.coords.latitude,
        longitude: currentPosition.coords.longitude,
        accuracy: currentPosition.coords.accuracy,
      }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.error?.message || "Could not update rider location");
    }

    return true;
  }

  useEffect(() => {
    if (!activeLocationAssignments.length || !token) return undefined;

    let cancelled = false;
    async function publishAll() {
      for (const assignment of activeLocationAssignments) {
        if (cancelled) return;
        try {
          await publishRiderLocation(assignment.orderNumber);
        } catch {
          // Background location publishing is best-effort; foreground actions still surface errors.
        }
      }
    }

    publishAll();
    const interval = setInterval(publishAll, 20000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [activeLocationAssignments.map((assignment) => `${assignment.orderNumber}:${assignment.status}`).join("|"), token]);

  async function updateDelivery(assignment) {
    const next = riderAction(assignment);
    if (!next) return;

    try {
      let position = null;
      if (["accept", "start-delivery"].includes(next.action)) {
        position = await getPreciseLocation();
        if (!position) return;
      }

      const response = await fetch(`${API_BASE_URL}/workers/rider/orders/${assignment.orderNumber}/${next.action}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error?.message || "Delivery update failed");
      }

      onDashboard(data.dashboard);
      if (position && ["RIDER_ACCEPTED", "OUT_FOR_DELIVERY"].includes(data.order.orderStatus)) {
        await publishRiderLocation(assignment.orderNumber, position);
      }
      Alert.alert("Delivery updated", `${assignment.orderNumber} is now ${data.order.orderStatus}.`);
    } catch (error) {
      Alert.alert("Delivery update failed", error.message);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.dashboardContent} showsVerticalScrollIndicator={false}>
      <View style={styles.onlinePanel}>
        <View>
          <Text style={styles.copy}>You are</Text>
          <Text style={styles.onlineText}>{dashboard.online ? "ONLINE" : "OFFLINE"}</Text>
        </View>
        <Text style={styles.riderIcon}>RD</Text>
      </View>

      <Text style={styles.listTitle}>New Assignments</Text>
      {!dashboard.assignments.length ? (
        <View style={styles.orderCard}>
          <Text style={styles.cardTitle}>No active deliveries</Text>
          <Text style={styles.copy}>Assigned orders will appear here after kitchen marks them ready.</Text>
        </View>
      ) : null}
      {dashboard.assignments.map((assignment) => (
        <View key={assignment.orderNumber} style={styles.orderCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>{assignment.orderNumber}</Text>
            <Text style={styles.smallCopy}>{assignment.time}</Text>
          </View>
          <Text style={styles.copy}>Pickup: {assignment.pickup}</Text>
          <Text style={styles.copy}>Drop-off: {assignment.dropoff}</Text>
          {assignment.deliveryLatitude ? (
            <Text style={styles.copy}>
              Customer pin: {Number(assignment.deliveryLatitude).toFixed(5)}, {Number(assignment.deliveryLongitude).toFixed(5)}
            </Text>
          ) : null}
          <Text style={styles.copy}>{assignment.customerName} - {assignment.customerPhone}</Text>
          <Text style={styles.copy}>Status: {assignment.status}</Text>
          {assignment.deliveryNotes ? <Text style={styles.copy}>Notes: {assignment.deliveryNotes}</Text> : null}
          {assignment.items.map((item) => (
            <Text key={`${assignment.orderNumber}-${item}`} style={styles.copy}>{item}</Text>
          ))}
          <Text style={styles.amount}>{assignment.amount}</Text>
          <View style={styles.actionRow}>
            <OutlineAction label="Navigate" onPress={() => Alert.alert("Navigation", "Map routing begins in Phase 8.")} />
            {riderAction(assignment) ? (
              <SolidAction label={riderAction(assignment).label} onPress={() => updateDelivery(assignment)} />
            ) : (
              <SolidAction label="Await Handover" onPress={() => Alert.alert("Waiting", "Kitchen must hand over this order before delivery starts.")} />
            )}
          </View>
        </View>
      ))}

      <View style={styles.metricGrid}>
        {dashboard.stats.map((stat) => (
          <Metric key={stat.label} {...stat} />
        ))}
      </View>

      <View style={styles.mapCard}>
        <Image source={mapImage} style={styles.mapBackground} />
        <Text style={styles.cardTitle}>Current Delivery</Text>
        <Text style={styles.mapPath}>Restaurant  ----  Rider  ----  Customer</Text>
        <Text style={styles.copy}>
          {activeLocationAssignments.length
            ? "Live location is publishing every 20 seconds while this delivery is active."
            : "Accept a delivery to begin precise location sharing."}
        </Text>
      </View>
      <Text style={styles.listTitle}>Completed Delivery History</Text>
      {!dashboard.completed?.length ? <Text style={styles.copy}>No completed deliveries yet.</Text> : null}
      {dashboard.completed?.map((assignment) => (
        <View key={`completed-${assignment.orderNumber}`} style={styles.orderCard}>
          <Text style={styles.cardTitle}>{assignment.orderNumber}</Text>
          <Text style={styles.copy}>{assignment.customerName}</Text>
          <Text style={styles.available}>Delivered</Text>
          <Text style={styles.amount}>{assignment.amount}</Text>
        </View>
      ))}
      <BottomTabs active="Home" tabs={["Home", "Deliveries", "Earnings", "Profile"]} />
    </ScrollView>
  );
}

function Field({ label, ...inputProps }) {
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <TextInput placeholderTextColor="#7c766b" style={styles.input} {...inputProps} />
    </View>
  );
}

function Metric({ label, value }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function Trust({ label }) {
  return (
    <View style={styles.trustItem}>
      <Text style={styles.trustMark}>H9</Text>
      <Text style={styles.trustText}>{label}</Text>
    </View>
  );
}

function SolidAction({ label, onPress }) {
  return (
    <Pressable style={styles.solidAction} onPress={onPress}>
      <Text style={styles.solidActionText}>{label}</Text>
    </Pressable>
  );
}

function OutlineAction({ label, onPress }) {
  return (
    <Pressable style={styles.outlineAction} onPress={onPress}>
      <Text style={styles.outlineActionText}>{label}</Text>
    </Pressable>
  );
}

function BottomTabs({ active, tabs }) {
  return (
    <View style={styles.bottomTabs}>
      {tabs.map((tab) => (
        <Text key={tab} style={[styles.bottomTabText, active === tab && styles.bottomTabActive]}>
          {tab}
        </Text>
      ))}
    </View>
  );
}

const colors = {
  black: "#0b0b0d",
  panel: "#151517",
  panelSoft: "#1d1d20",
  gold: "#f5aa15",
  goldSoft: "#f3d98f",
  orange: "#ffb21a",
  white: "#fffaf0",
  muted: "#b9b3a7",
  line: "rgba(255,250,240,0.12)",
  red: "#ff3b30",
  green: "#6ee36c",
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  screen: {
    flex: 1,
    backgroundColor: colors.black,
  },
  content: {
    flexGrow: 1,
    padding: 20,
  },
  centerContent: {
    alignItems: "center",
    justifyContent: "center",
  },
  heroLogo: {
    width: 205,
    height: 205,
    resizeMode: "contain",
    marginBottom: 8,
  },
  loginLogo: {
    width: 142,
    height: 142,
    resizeMode: "contain",
    marginBottom: 18,
  },
  foodPlate: {
    width: "100%",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(245,170,21,0.32)",
    backgroundColor: "rgba(255,250,240,0.05)",
    padding: 22,
    alignItems: "center",
    marginBottom: 22,
  },
  foodPlateText: {
    color: colors.gold,
    fontSize: 48,
    fontWeight: "900",
  },
  foodPlateSub: {
    color: colors.white,
    fontWeight: "900",
    marginTop: 4,
  },
  workerFoodHero: {
    width: "100%",
    height: 205,
    resizeMode: "cover",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(245,170,21,0.34)",
    marginBottom: 22,
  },
  bigTitle: {
    color: colors.gold,
    fontSize: 25,
    fontWeight: "900",
    textTransform: "uppercase",
    marginBottom: 8,
  },
  sectionTitle: {
    color: colors.white,
    fontSize: 22,
    fontWeight: "900",
    textTransform: "uppercase",
    marginBottom: 8,
  },
  copy: {
    color: colors.muted,
    lineHeight: 20,
  },
  copyCenter: {
    color: colors.white,
    lineHeight: 21,
    textAlign: "center",
    marginBottom: 18,
  },
  trustRow: {
    flexDirection: "row",
    gap: 12,
    marginVertical: 22,
  },
  trustItem: {
    alignItems: "center",
  },
  trustMark: {
    color: colors.gold,
    fontWeight: "900",
    marginBottom: 4,
  },
  trustText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  loginPanel: {
    width: "100%",
    gap: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.panel,
    padding: 16,
  },
  label: {
    color: "rgba(255,250,240,0.84)",
    fontWeight: "900",
    marginBottom: 8,
  },
  input: {
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    color: colors.white,
    backgroundColor: "rgba(255,250,240,0.07)",
    paddingHorizontal: 14,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  smallCopy: {
    color: colors.muted,
    fontSize: 12,
  },
  goldText: {
    color: colors.gold,
    fontSize: 12,
    fontWeight: "900",
  },
  primaryButton: {
    minHeight: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.orange,
    paddingHorizontal: 14,
    marginTop: 8,
  },
  primaryText: {
    color: "#160d03",
    fontWeight: "900",
    textTransform: "uppercase",
  },
  disabled: {
    opacity: 0.55,
  },
  version: {
    color: colors.muted,
    marginTop: 30,
  },
  roleCircle: {
    width: 132,
    height: 132,
    borderRadius: 66,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.panel,
    marginVertical: 18,
  },
  roleInitial: {
    color: colors.gold,
    fontSize: 54,
    fontWeight: "900",
  },
  bigName: {
    color: colors.white,
    fontSize: 24,
    fontWeight: "900",
    marginBottom: 5,
  },
  staffId: {
    color: colors.white,
    fontSize: 16,
    marginBottom: 18,
  },
  rolePill: {
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 20,
    marginBottom: 18,
  },
  rolePillText: {
    color: colors.white,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  progressTrack: {
    width: 150,
    height: 5,
    borderRadius: 999,
    backgroundColor: "rgba(255,250,240,0.16)",
    overflow: "hidden",
  },
  progressFill: {
    width: "55%",
    height: "100%",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    backgroundColor: colors.black,
  },
  menuButton: {
    width: 46,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,250,240,0.06)",
  },
  menuText: {
    color: colors.gold,
    fontSize: 11,
    fontWeight: "900",
  },
  headerTitle: {
    flex: 1,
  },
  appName: {
    color: colors.white,
    fontSize: 16,
    fontWeight: "900",
  },
  bell: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.line,
  },
  bellText: {
    color: colors.gold,
    fontWeight: "900",
  },
  dashboardContent: {
    padding: 14,
    paddingBottom: 28,
  },
  metricGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 16,
  },
  metric: {
    width: "48.8%",
    minHeight: 82,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.panel,
    padding: 12,
  },
  metricValue: {
    color: colors.white,
    fontSize: 25,
    fontWeight: "900",
    marginBottom: 5,
  },
  metricLabel: {
    color: colors.muted,
    fontSize: 12,
  },
  listTitle: {
    color: colors.gold,
    fontWeight: "900",
    textTransform: "uppercase",
    marginBottom: 10,
  },
  orderCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.panel,
    padding: 13,
    marginBottom: 12,
    gap: 5,
  },
  cardTitle: {
    color: colors.white,
    fontWeight: "900",
  },
  divider: {
    height: 1,
    backgroundColor: colors.line,
    marginVertical: 6,
  },
  amount: {
    color: colors.gold,
    fontWeight: "900",
    alignSelf: "flex-end",
    marginTop: 4,
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  solidAction: {
    flex: 1,
    minHeight: 42,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.orange,
    paddingHorizontal: 10,
  },
  solidActionText: {
    color: "#160d03",
    fontSize: 11,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  outlineAction: {
    flex: 1,
    minHeight: 42,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.red,
    paddingHorizontal: 10,
  },
  outlineActionText: {
    color: colors.red,
    fontSize: 11,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  tabRow: {
    flexDirection: "row",
    gap: 7,
    marginBottom: 14,
  },
  statusTab: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.panel,
    padding: 9,
  },
  statusTabActive: {
    borderColor: colors.gold,
  },
  statusTabText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "900",
  },
  statusTabTextActive: {
    color: colors.gold,
  },
  countBubble: {
    alignSelf: "flex-start",
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: colors.orange,
    color: "#160d03",
    fontSize: 11,
    fontWeight: "900",
    paddingHorizontal: 6,
    marginTop: 4,
  },
  riderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.line,
  },
  riderRowActive: {
    borderColor: colors.gold,
    backgroundColor: "rgba(245,170,21,0.1)",
  },
  assignmentBox: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 10,
    marginTop: 8,
    gap: 5,
  },
  available: {
    color: colors.green,
    fontSize: 12,
    fontWeight: "900",
  },
  busy: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "900",
  },
  onlinePanel: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.panel,
    padding: 16,
    marginBottom: 16,
  },
  onlineText: {
    color: colors.green,
    fontSize: 20,
    fontWeight: "900",
  },
  riderIcon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    overflow: "hidden",
    color: "#160d03",
    backgroundColor: colors.orange,
    textAlign: "center",
    textAlignVertical: "center",
    fontWeight: "900",
  },
  mapCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.panelSoft,
    padding: 14,
    marginBottom: 14,
    overflow: "hidden",
  },
  mapBackground: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
    opacity: 0.34,
    resizeMode: "cover",
  },
  mapPath: {
    color: colors.gold,
    fontWeight: "900",
    marginVertical: 18,
    textAlign: "center",
  },
  bottomTabs: {
    flexDirection: "row",
    justifyContent: "space-around",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.panel,
    paddingVertical: 11,
    marginTop: 6,
  },
  bottomTabText: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "900",
  },
  bottomTabActive: {
    color: colors.gold,
  },
});
