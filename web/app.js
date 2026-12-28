import { firebaseConfig } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  writeBatch
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import {
  getBlob,
  getStorage,
  ref,
  uploadBytes
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-storage.js";

const appView = document.querySelector("#app-view");
const loginView = document.querySelector("#login-view");
const moduleView = document.querySelector("#module-view");
const dashboard = document.querySelector("#dashboard");
const recordDialog = document.querySelector("#record-dialog");
const recordForm = document.querySelector("#record-form");
const formFields = document.querySelector("#form-fields");
const navigation = document.querySelector("#navigation");
const appMessage = document.querySelector("#app-message");
const loginError = document.querySelector("#login-error");
const setupNotice = document.querySelector("#setup-notice");

const fields = (items) => items.map(([key, label, type = "text", required = false, options]) =>
  ({ key, label, type, required, options }));
const status = (values) => values.map((value) => [value, value]);
const employeeStates = status(["Activo", "Inactivo"]);
const contractStates = status(["Activo", "Inactivo"]);
const schemas = {
  employees: {
    title: "Empleados", singular: "empleado", icon: "01",
    columns: ["nombre", "cedula", "telefono", "estado"],
    fields: fields([
      ["nombre", "Nombre completo", "text", true], ["cedula", "Cédula", "text", true],
      ["alias", "Alias"], ["telefono", "Teléfono", "tel"], ["email", "Correo", "email"],
      ["estado", "Estado", "select", true, employeeStates], ["fechaRegistro", "Fecha de registro", "date"],
      ["fotoPath", "Foto de perfil", "file"], ["cedulaFrentePath", "Foto de cédula (frente)", "file"],
      ["cedulaDorsoPath", "Foto de cédula (dorso)", "file"], ["comentarios", "Comentarios", "textarea"]
    ])
  },
  contracts: {
    title: "Contratos", singular: "contrato", icon: "02",
    columns: ["employeeId", "puesto", "fechaInicio", "fechaFin", "estado"],
    fields: fields([
      ["employeeId", "Empleado", "employee", true], ["fechaInicio", "Inicio", "date", true],
      ["fechaFin", "Fin previsto", "date"], ["estado", "Estado", "select", true, contractStates],
      ["descripcion", "Descripción", "textarea"], ["puesto", "Puesto", "text", true],
      ["salarioMensual", "Salario mensual", "number", true], ["horasDiarias", "Horas diarias", "number", true],
      ["fechaFinReal", "Fecha de finalización real", "date"], ["motivoFin", "Motivo de finalización", "select", false,
        status(["Fin de contrato por tiempo determinado", "Abandono de trabajo", "Renuncia del trabajador", "Otro"])],
      ["rutaPdf", "Contrato PDF / archivo", "file"]
    ])
  },
  deductions: {
    title: "Deudas y pagos", singular: "movimiento", icon: "03",
    columns: ["contractId", "detalle", "tipo", "cantidad", "fecha"],
    fields: fields([
      ["contractId", "Contrato", "contract", true], ["detalle", "Detalle", "text", true],
      ["fecha", "Fecha", "date", true], ["cantidad", "Cantidad", "number", true],
      ["tipo", "Tipo", "select", true, status(["Deuda", "Pago"])]
    ])
  },
  advances: {
    title: "Adelantos y vales", singular: "adelanto", icon: "04",
    columns: ["employeeId", "concepto", "monto", "fecha", "estado"],
    fields: fields([
      ["employeeId", "Empleado", "employee", true], ["monto", "Monto", "number", true],
      ["concepto", "Concepto", "text", true], ["fecha", "Fecha", "date", true],
      ["estado", "Estado", "select", true, status(["Pendiente", "Saldado"])],
      ["fechaSaldado", "Fecha de pago", "date"], ["observaciones", "Observaciones", "textarea"]
    ])
  },
  attendance_records: {
    title: "Asistencia", singular: "asistencia", icon: "05",
    columns: ["employeeId", "fecha", "tipo", "minutosTarde", "esJustificada"],
    fields: fields([
      ["employeeId", "Empleado", "employee", true], ["contractId", "Contrato", "contract"],
      ["fecha", "Fecha", "date", true], ["tipo", "Tipo", "select", true, status([
        "A Tiempo", "Llegada Tardía", "Falta Justificada", "Falta Injustificada", "Permiso Especial", "Salida Temprana"
      ])], ["tipoEntrada", "Hora de entrada", "time"], ["tipoSalida", "Hora de salida", "time"],
      ["minutosTarde", "Minutos tarde", "number"], ["esJustificada", "Justificada", "checkbox"],
      ["criterioTardanza", "Criterio de tardanza", "text"], ["comprobantePath", "Comprobante", "file"],
      ["observaciones", "Observaciones", "textarea"]
    ])
  },
  daily_tasks: {
    title: "Tareas y servicios", singular: "tarea", icon: "06",
    columns: ["employeeId", "fecha", "descripcion", "cantidad", "totalTarea", "estado"],
    fields: fields([
      ["employeeId", "Empleado", "employee", true], ["fecha", "Fecha", "date", true],
      ["descripcion", "Descripción", "text", true], ["cantidad", "Cantidad", "number", true],
      ["valorUnitario", "Valor unitario", "number", true], ["totalTarea", "Total calculado", "computed"],
      ["estado", "Estado", "select", true, status(["Completada", "Pendiente"])],
      ["observaciones", "Observaciones", "textarea"]
    ])
  },
  payroll_receipts: {
    title: "Nómina", singular: "recibo de nómina", icon: "07",
    columns: ["employeeId", "periodo", "salarioBruto", "deduccionesTotal", "netoAPagar", "estado"],
    fields: fields([
      ["employeeId", "Empleado", "employee", true], ["periodo", "Período", "text", true],
      ["fechaEmision", "Fecha de emisión", "date", true], ["salarioBruto", "Salario bruto", "number", true],
      ["deduccionesTotal", "Deducciones", "number", true], ["adelantosLiquidados", "Adelantos liquidados", "number", true],
      ["netoAPagar", "Neto a pagar (calculado)", "computed"], ["estado", "Estado", "select", true,
        status(["Emitido", "Pagado"])], ["rutaPdf", "Recibo PDF / archivo", "file"]
    ])
  },
  tools_inventory: {
    title: "Inventario de herramientas", singular: "herramienta", icon: "08",
    columns: ["nombre", "tipo", "cantidad", "valor"],
    fields: fields([
      ["nombre", "Nombre", "text", true], ["tipo", "Tipo", "select", true,
        status(["Herramienta", "EPP", "Equipo"])], ["cantidad", "Cantidad", "number", true],
      ["descripcion", "Descripción", "textarea"], ["valor", "Valor unitario", "number"],
      ["fechaRegistro", "Fecha de registro", "date"]
    ])
  },
  tool_assignments: {
    title: "Asignaciones de herramientas", singular: "asignación", icon: "09",
    columns: ["employeeId", "toolId", "cantidad", "fechaAsignacion", "estado", "responsabilidadDaño"],
    fields: fields([
      ["employeeId", "Empleado", "employee", true], ["toolId", "Herramienta", "tool", true],
      ["cantidad", "Cantidad", "number", true], ["condicionEntrega", "Condición al entregar", "select", true,
        status(["Excelente", "Bueno", "Regular", "Dañado"])],
      ["condicionActual", "Condición actual", "select", true,
        status(["Excelente", "Bueno", "Regular", "Dañado"])],
      ["fechaAsignacion", "Fecha de asignación", "date", true], ["fechaDevolucion", "Fecha de devolución", "date"],
      ["estado", "Estado", "select", true, status(["Disponible", "Asignado", "Perdido", "Descartado"])],
      ["responsabilidadDaño", "Responsabilidad por daños", "checkbox"], ["observaciones", "Observaciones", "textarea"]
    ])
  },
  employee_attachments: {
    title: "Archivos de empleados", singular: "archivo", icon: "10",
    columns: ["employeeId", "nombreArchivo", "fecha"],
    fields: fields([
      ["employeeId", "Empleado", "employee", true], ["nombreArchivo", "Nombre del archivo", "text", true],
      ["uriPath", "Archivo", "file", true], ["fecha", "Fecha", "date", true]
    ])
  },
  employee_logs: {
    title: "Comentarios de empleados", singular: "comentario", icon: "11",
    columns: ["employeeId", "comentario", "fecha"],
    fields: fields([
      ["employeeId", "Empleado", "employee", true], ["comentario", "Comentario", "textarea", true],
      ["fecha", "Fecha", "date", true]
    ])
  },
  app_settings: {
    title: "Ajustes", singular: "ajuste", icon: "12",
    columns: ["nombreEmpresa", "nombreUsuario", "salarioMinimoSugerido", "themePalette", "modoNavideno"],
    fields: fields([
      ["nombreEmpresa", "Nombre de la empresa", "text", true], ["nombreUsuario", "Usuario administrador", "text", true],
      ["logoPath", "Logotipo", "file"], ["darkTheme", "Tema oscuro", "select", false,
        status(["Predeterminado", "Activado", "Desactivado"])],
      ["themePalette", "Paleta de colores", "select", true,
        status(["NAVY", "GREEN", "PURPLE", "ORANGE"])],
      ["salarioMinimoSugerido", "Salario mínimo sugerido", "number"],
      ["modoNavideno", "Modo navideño", "checkbox"]
    ])
  },
  audit_logs: {
    title: "Auditoría", singular: "registro de auditoría", icon: "13",
    columns: ["fecha", "usuario", "accion", "modulo", "detalle"],
    fields: fields([
      ["usuario", "Usuario", "text", true], ["accion", "Acción", "text", true],
      ["modulo", "Módulo", "text", true], ["detalle", "Detalle", "textarea", true],
      ["fecha", "Fecha", "date", true]
    ])
  },
  deletion_logs: {
    title: "Historial de eliminaciones", singular: "registro de eliminación", icon: "14",
    columns: ["timestamp", "collectionName", "documentId"],
    fields: fields([
      ["collectionName", "Colección", "text", true], ["documentId", "ID del registro", "text", true],
      ["timestamp", "Fecha", "date", true]
    ])
  }
};

const navGroups = [
  { title: "Resumen", items: [["dashboard", "Inicio"]] },
  { title: "Personal", items: [
    ["employees", "Empleados"], ["contracts", "Contratos"], ["deductions", "Deudas y pagos"],
    ["advances", "Adelantos y vales"], ["attendance_records", "Asistencia"], ["daily_tasks", "Tareas y servicios"]
  ] },
  { title: "Administración", items: [
    ["payroll_receipts", "Nómina"], ["tools_inventory", "Herramientas"],
    ["tool_assignments", "Asignaciones"], ["employee_attachments", "Archivos"],
    ["employee_logs", "Comentarios"]
  ] },
  { title: "Sistema", items: [
    ["app_settings", "Ajustes"], ["audit_logs", "Auditoría"], ["deletion_logs", "Eliminaciones"]
  ] }
];
const cached = new Map();
let activeModule = "dashboard";
let editingId = null;
let currentUserId = null;
let authCheckVersion = 0;
let messageTimeout;
let auth;
let db;
let storage;

function isConfigured() {
  return firebaseConfig.apiKey
    && firebaseConfig.projectId
    && !Object.values(firebaseConfig).some((value) => value.startsWith("REEMPLAZAR"));
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function showMessage(text, kind = "info") {
  appMessage.textContent = text;
  appMessage.className = `notice notice-${kind}`;
  appMessage.hidden = false;
  clearTimeout(messageTimeout);
  messageTimeout = setTimeout(() => { appMessage.hidden = true; }, 6000);
}

function readableError(error) {
  const messages = {
    "auth/invalid-credential": "Correo o contraseña incorrectos.",
    "auth/invalid-email": "El correo no tiene un formato válido.",
    "auth/too-many-requests": "Demasiados intentos. Espera un momento y vuelve a intentar.",
    "auth/unauthorized-domain": "Este dominio no está autorizado en Firebase Authentication.",
    "auth/operation-not-allowed": "Habilita el proveedor de acceso correspondiente en Firebase Authentication.",
    "auth/popup-blocked": "El navegador bloqueó la ventana de Google. Permite las ventanas emergentes e inténtalo de nuevo.",
    "auth/popup-closed-by-user": "Se cerró la ventana de Google antes de completar el acceso.",
    "permission-denied": "Firebase rechazó la operación. Verifica las reglas y los permisos de la cuenta.",
    "storage/unauthorized": "No tienes permiso para subir este archivo.",
    "storage/invalid-format": "El formato del archivo no está permitido."
  };
  return messages[error.code] || error.message || "Ocurrió un error inesperado.";
}

function buildNavigation() {
  navigation.replaceChildren();
  for (const group of navGroups) {
    const section = document.createElement("section");
    section.className = "nav-group";
    const heading = document.createElement("p");
    heading.className = "nav-heading";
    heading.textContent = group.title;
    section.append(heading);
    for (const [id, label] of group.items) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "nav-item";
      button.dataset.module = id;
      button.textContent = label;
      section.append(button);
    }
    navigation.append(section);
  }
}

async function loadCollection(name, force = false) {
  if (!force && cached.has(name)) return cached.get(name);
  const snapshot = await getDocs(collection(db, name));
  const records = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
  cached.set(name, records);
  return records;
}

function labelFor(collectionName, id) {
  if (!id) return "—";
  const record = (cached.get(collectionName) || []).find((item) => item.id === String(id));
  if (!record) return String(id);
  return record.nombre || record.nombreEmpresa || record.descripcion || record.periodo || record.id;
}

function displayValue(value, field) {
  if (value === null || value === undefined || value === "") return "—";
  if (field.type === "employee") return labelFor("employees", value);
  if (field.type === "contract") {
    const contract = (cached.get("contracts") || []).find((item) => item.id === String(value));
    return contract ? `${labelFor("employees", contract.employeeId)} · ${contract.puesto || "Contrato"}` : String(value);
  }
  if (field.type === "tool") return labelFor("tools_inventory", value);
  if (field.type === "date") {
    const date = new Date(Number(value));
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString("es");
  }
  if (field.type === "checkbox") return value ? "Sí" : "No";
  if (field.type === "file") {
    return "Abrir archivo";
  }
  if (field.type === "number" && /monto|salario|valor|cantidad|total|neto|deducciones/i.test(field.key)) {
    return Number(value).toLocaleString("es-NI", { style: "currency", currency: "NIO" });
  }
  return String(value);
}

function createField(field, record = {}) {
  const wrapper = document.createElement("label");
  wrapper.className = `form-field${field.type === "textarea" ? " field-wide" : ""}`;
  wrapper.append(document.createTextNode(field.label));
  const input = field.type === "textarea" ? document.createElement("textarea") : document.createElement("input");
  input.name = field.key;
  input.dataset.type = field.type;
  input.required = field.required;
  if (field.type === "select" || ["employee", "contract", "tool"].includes(field.type)) {
    const select = document.createElement("select");
    select.name = field.key;
    select.dataset.type = field.type;
    select.required = field.required;
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Seleccionar…";
    select.append(placeholder);
    const options = field.type === "select"
      ? field.options
      : (cached.get(field.type === "employee" ? "employees" : field.type === "contract" ? "contracts" : "tools_inventory") || [])
        .map((item) => {
          const label = field.type === "employee" ? item.nombre
            : field.type === "tool" ? item.nombre
              : `${labelFor("employees", item.employeeId)} · ${item.puesto || "Contrato"}`;
          return [item.id, label];
        });
    for (const [value, label] of options || []) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      select.append(option);
    }
    select.value = field.key === "darkTheme" && record[field.key] === true ? "Activado"
      : field.key === "darkTheme" && record[field.key] === false ? "Desactivado"
        : field.key === "darkTheme" && record[field.key] == null ? "Predeterminado"
          : String(record[field.key] ?? "");
    wrapper.append(select);
    return wrapper;
  }
  if (field.type === "computed") {
    input.type = "number";
    input.readOnly = true;
    input.value = record[field.key] ?? "";
    input.dataset.computed = field.key;
    wrapper.append(input);
    return wrapper;
  }
  if (field.type === "textarea") {
    input.rows = 3;
    input.value = record[field.key] ?? "";
  } else if (field.type === "checkbox") {
    input.type = "checkbox";
    input.checked = Boolean(record[field.key]);
    wrapper.classList.add("checkbox-field");
  } else if (field.type === "file") {
    input.type = "file";
    input.accept = "image/*,.pdf,.doc,.docx";
    input.required = field.required && !record[field.key];
    if (record[field.key]) {
      const link = document.createElement("button");
      link.type = "button";
      link.dataset.file = record[field.key];
      link.className = "file-link file-button";
      link.textContent = "Ver archivo actual";
      wrapper.append(link);
    }
  } else {
    input.type = field.type === "date" || field.type === "time" ? field.type : field.type === "number" ? "number" : field.type;
    if (field.type === "date" && record[field.key]) input.value = dateInputValue(record[field.key]);
    else if (field.type === "date" && field.key === "fechaRegistro") input.value = dateInputValue(Date.now());
    else if (field.type !== "time") input.value = record[field.key] ?? "";
    if (field.type === "number") {
      input.step = "any";
      input.min = "0";
    }
  }
  wrapper.append(input);
  return wrapper;
}

function dateInputValue(value) {
  const date = new Date(Number(value));
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

async function prepareForm(moduleName, id = null) {
  const schema = schemas[moduleName];
  for (const field of schema.fields) {
    if (["employee", "contract", "tool"].includes(field.type)) {
      const collectionName = field.type === "employee" ? "employees"
        : field.type === "contract" ? "contracts" : "tools_inventory";
      await loadCollection(collectionName, true);
    }
  }
  const current = id ? (cached.get(moduleName) || []).find((item) => item.id === id) || {} : {};
  editingId = id;
  formFields.replaceChildren();
  for (const field of schema.fields) formFields.append(createField(field, current));
  document.querySelector("#dialog-title").textContent = id ? `Editar ${schema.singular}` : `Nuevo ${schema.singular}`;
  document.querySelector("#dialog-eyebrow").textContent = schema.title;
  document.querySelector("#form-error").hidden = true;
  if (moduleName === "app_settings" && !id) {
    document.querySelector('[name="nombreEmpresa"]').value = "Bendición de Dios";
    document.querySelector('[name="nombreUsuario"]').value = auth.currentUser?.displayName || "Administrador";
  }
  updateComputedFields();
  recordDialog.showModal();
}

function updateComputedFields() {
  const formData = new FormData(recordForm);
  const quantity = Number(formData.get("cantidad") || 0);
  const unitValue = Number(formData.get("valorUnitario") || 0);
  const gross = Number(formData.get("salarioBruto") || 0);
  const deductions = Number(formData.get("deduccionesTotal") || 0);
  const advances = Number(formData.get("adelantosLiquidados") || 0);
  const taskTotal = formFields.querySelector('[data-computed="totalTarea"]');
  const payrollTotal = formFields.querySelector('[data-computed="netoAPagar"]');
  if (taskTotal) taskTotal.value = (quantity * unitValue).toFixed(2);
  if (payrollTotal) payrollTotal.value = (gross - deductions - advances).toFixed(2);
}

function serializeForm(schema) {
  const values = {};
  for (const field of schema.fields) {
    const input = recordForm.elements.namedItem(field.key);
    if (field.type === "file") {
      if (input.files?.[0]) values[field.key] = input.files[0];
      continue;
    }
    let value;
    if (field.type === "checkbox") value = input.checked;
    else if (field.type === "date") value = input.value ? new Date(`${input.value}T12:00:00`).getTime() : null;
    else if (field.type === "computed") value = Number(input.value || 0);
    else if (field.type === "number") value = input.value === "" ? null : Number(input.value);
    else if (field.type === "select" && field.key === "darkTheme") {
      value = input.value === "Predeterminado" ? null : input.value === "Activado";
    } else value = input.value.trim() || null;
    if (value !== null || field.required || field.type === "checkbox") values[field.key] = value;
  }
  return values;
}

async function uploadSelectedFiles(schema, values, previous) {
  for (const field of schema.fields.filter((item) => item.type === "file")) {
    const file = values[field.key];
    if (!file) {
      values[field.key] = previous[field.key] ?? null;
      continue;
    }
    if (file.size > 10 * 1024 * 1024) throw new Error("Cada archivo debe pesar menos de 10 MB.");
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `employee-files/${auth.currentUser.uid}/${Date.now()}-${safeName}`;
    await uploadBytes(ref(storage, path), file, { contentType: file.type });
    values[field.key] = path;
  }
}

function auditRecord(action, moduleName, detail) {
  return {
    usuario: auth.currentUser?.email || "Administrador",
    accion: action,
    modulo: schemas[moduleName]?.title || moduleName,
    detalle: detail,
    fecha: Date.now(),
    syncId: crypto.randomUUID()
  };
}

async function saveRecord(event) {
  event.preventDefault();
  const schema = schemas[activeModule];
  const errorBox = document.querySelector("#form-error");
  const saveButton = document.querySelector("#save-button");
  errorBox.hidden = true;
  saveButton.disabled = true;
  try {
    const values = serializeForm(schema);
    const previous = editingId
      ? (cached.get(activeModule) || []).find((item) => item.id === editingId) || {}
      : {};
    for (const field of schema.fields) {
      if (field.required && (values[field.key] === null || values[field.key] === undefined || values[field.key] === "")) {
        throw new Error(`El campo "${field.label}" es obligatorio.`);
      }
    }
    if (activeModule === "employees") {
      const employees = await loadCollection("employees", true);
      const cedula = String(values.cedula).trim().toLocaleLowerCase("es");
      if (employees.some((employee) =>
        employee.id !== editingId && String(employee.cedula || "").trim().toLocaleLowerCase("es") === cedula)) {
        throw new Error("Ya existe un empleado con esa cédula.");
      }
    }
    await uploadSelectedFiles(schema, values, previous);
    const batch = writeBatch(db);
    if (activeModule === "app_settings") {
      values.id = 1;
      values.lastUpdated = Date.now();
      batch.set(doc(db, "app_settings", "global"), values, { merge: true });
    } else {
      values.lastUpdated = Date.now();
      if (!editingId) values.syncId = crypto.randomUUID();
      if (editingId) batch.set(doc(db, activeModule, editingId), values, { merge: true });
      else batch.set(doc(collection(db, activeModule)), values);
    }
    batch.set(doc(collection(db, "audit_logs")), auditRecord(
      editingId ? "ACTUALIZACION" : "CREACION", activeModule,
      `${editingId ? "Actualizó" : "Creó"} ${schema.singular}.`
    ));
    await batch.commit();
    cached.delete(activeModule);
    cached.delete("audit_logs");
    recordDialog.close();
    showMessage(`${schema.singular[0].toUpperCase()}${schema.singular.slice(1)} guardado correctamente.`, "success");
    await renderActiveModule();
  } catch (error) {
    errorBox.textContent = readableError(error);
    errorBox.hidden = false;
  } finally {
    saveButton.disabled = false;
  }
}

async function hasLinkedRecords(moduleName, id) {
  const relationships = {
    employees: [
      ["contracts", "employeeId"], ["advances", "employeeId"], ["attendance_records", "employeeId"],
      ["daily_tasks", "employeeId"], ["payroll_receipts", "employeeId"], ["tool_assignments", "employeeId"],
      ["employee_attachments", "employeeId"], ["employee_logs", "employeeId"]
    ],
    contracts: [["deductions", "contractId"]],
    tools_inventory: [["tool_assignments", "toolId"]]
  };
  for (const [collectionName, field] of relationships[moduleName] || []) {
    const records = await loadCollection(collectionName, true);
    if (records.some((record) => String(record[field]) === id)) return true;
  }
  return false;
}

async function removeRecord(moduleName, id) {
  const schema = schemas[moduleName];
  const record = (cached.get(moduleName) || []).find((item) => item.id === id);
  if (!record || !confirm(`¿Eliminar este ${schema.singular}? Esta acción no se puede deshacer.`)) return;
  try {
    if (await hasLinkedRecords(moduleName, id)) {
      showMessage("No se puede eliminar: hay registros relacionados. Inactiva el registro o elimina primero sus relaciones.", "error");
      return;
    }
    const batch = writeBatch(db);
    batch.delete(doc(db, moduleName, id));
    batch.set(doc(collection(db, "deletion_logs")), {
      collectionName: moduleName, documentId: id, timestamp: Date.now()
    });
    batch.set(doc(collection(db, "audit_logs")), auditRecord(
      "ELIMINACION", moduleName, `Eliminó ${schema.singular} (${id}).`
    ));
    await batch.commit();
    cached.delete(moduleName);
    cached.delete("audit_logs");
    cached.delete("deletion_logs");
    showMessage(`${schema.singular[0].toUpperCase()}${schema.singular.slice(1)} eliminado.`, "success");
    await renderActiveModule();
  } catch (error) {
    showMessage(readableError(error), "error");
  }
}

function formatCell(record, key, schema) {
  const field = schema.fields.find((item) => item.key === key) || { key, type: "text" };
  const value = displayValue(record[key], field);
  if (field.type === "file" && /^https?:\/\//i.test(String(record[key] || ""))) {
    const link = document.createElement("a");
    link.href = record[key];
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = value;
    return link;
  }
  if (field.type === "file" && record[key]) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.file = record[key];
    button.className = "file-link file-button";
    button.textContent = value;
    return button;
  }
  return document.createTextNode(value);
}

function createTable(moduleName, records, emptyMessage = "Aún no hay registros en este módulo.") {
  const schema = schemas[moduleName];
  const wrapper = document.createElement("div");
  wrapper.className = "table-wrap";
  const table = document.createElement("table");
  const thead = document.createElement("thead");
  const header = document.createElement("tr");
  for (const key of schema.columns) {
    const th = document.createElement("th");
    th.textContent = schema.fields.find((item) => item.key === key)?.label || key;
    header.append(th);
  }
  const actionsHeading = document.createElement("th");
  actionsHeading.textContent = "Acciones";
  header.append(actionsHeading);
  thead.append(header);
  const tbody = document.createElement("tbody");
  for (const record of records) {
    const row = document.createElement("tr");
    for (const key of schema.columns) {
      const cell = document.createElement("td");
      cell.append(formatCell(record, key, schema));
      row.append(cell);
    }
    const actions = document.createElement("td");
    actions.className = "row-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "button button-small button-secondary";
    edit.dataset.action = "edit";
    edit.dataset.id = record.id;
    edit.textContent = "Editar";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "button button-small button-danger";
    remove.dataset.action = "delete";
    remove.dataset.id = record.id;
    remove.textContent = "Eliminar";
    actions.append(edit, remove);
    row.append(actions);
    tbody.append(row);
  }
  table.append(thead, tbody);
  wrapper.append(table);
  if (!records.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = emptyMessage;
    wrapper.append(empty);
  }
  return wrapper;
}

function searchable(record, schema) {
  const display = schema.fields.map((field) => displayValue(record[field.key], field)).join(" ");
  return `${display} ${record.id || ""}`.toLocaleLowerCase("es");
}

async function renderActiveModule() {
  const title = document.querySelector("#page-title");
  const addButton = document.querySelector("#add-button");
  const printButton = document.querySelector("#print-button");
  const search = document.querySelector("#module-search")?.value.toLocaleLowerCase("es") || "";
  document.querySelectorAll(".nav-item").forEach((item) =>
    item.classList.toggle("active", item.dataset.module === activeModule));
  dashboard.hidden = activeModule !== "dashboard";
  moduleView.hidden = activeModule === "dashboard";
  addButton.hidden = activeModule === "dashboard";
  printButton.hidden = activeModule === "dashboard";
  if (activeModule === "dashboard") {
    title.textContent = "Resumen";
    moduleView.replaceChildren();
    await renderDashboard();
    return;
  }
  const schema = schemas[activeModule];
  title.textContent = schema.title;
  moduleView.replaceChildren();
  const heading = document.createElement("div");
  heading.className = "module-heading";
  const summary = document.createElement("p");
  summary.className = "muted";
  summary.textContent = "Administra los registros guardados en Firebase.";
  const controls = document.createElement("div");
  controls.className = "module-controls";
  const searchInput = document.createElement("input");
  searchInput.id = "module-search";
  searchInput.type = "search";
  searchInput.placeholder = `Buscar ${schema.title.toLocaleLowerCase("es")}…`;
  searchInput.setAttribute("aria-label", `Buscar ${schema.title}`);
  searchInput.value = search;
  controls.append(searchInput);
  heading.append(summary, controls);
  moduleView.append(heading);
  const loading = document.createElement("p");
  loading.className = "empty-state";
  loading.textContent = "Cargando registros…";
  moduleView.append(loading);
  try {
    let records = await loadCollection(activeModule);
    if (activeModule === "app_settings" && !records.length) {
      records = [{ id: "global", idNumber: 1, nombreEmpresa: "Bendición de Dios", nombreUsuario: "Administrador" }];
      cached.set(activeModule, records);
    }
    const visible = records.filter((record) => searchable(record, schema).includes(search));
    moduleView.replaceChildren(heading, createTable(activeModule, visible));
    if (activeModule === "app_settings") {
      addButton.textContent = records.some((item) => item.id === "global") ? "Editar ajustes" : "Configurar";
      addButton.hidden = records.some((item) => item.id === "global") === false;
    } else addButton.textContent = `Nuevo ${schema.singular}`;
    searchInput.addEventListener("input", () => {
      const currentRecords = cached.get(activeModule) || [];
      const query = searchInput.value.toLocaleLowerCase("es");
      const matches = currentRecords.filter((record) => searchable(record, schema).includes(query));
      const table = moduleView.querySelector(".table-wrap");
      const emptyMessage = query ? "No se encontraron coincidencias." : "Aún no hay registros en este módulo.";
      if (table) table.replaceWith(createTable(activeModule, matches, emptyMessage));
    });
  } catch (error) {
    loading.textContent = readableError(error);
    loading.classList.add("notice-error");
  }
}

async function renderDashboard() {
  dashboard.replaceChildren();
  const greeting = document.createElement("div");
  greeting.className = "welcome-card";
  const name = document.createElement("div");
  name.innerHTML = `<p class="eyebrow">Bienvenido</p><h2>${escapeHtml(auth.currentUser?.displayName || auth.currentUser?.email || "Administrador")}</h2><p>Resumen actualizado de tu negocio.</p>`;
  const date = document.createElement("span");
  date.className = "date-pill";
  date.textContent = new Date().toLocaleDateString("es", { dateStyle: "long" });
  greeting.append(name, date);
  dashboard.append(greeting);
  const cards = document.createElement("div");
  cards.className = "metric-grid";
  const loading = document.createElement("p");
  loading.className = "muted";
  loading.textContent = "Cargando resumen…";
  dashboard.append(cards, loading);
  try {
    const [employees, contracts, deductions, advances] = await Promise.all([
      loadCollection("employees"), loadCollection("contracts"),
      loadCollection("deductions"), loadCollection("advances")
    ]);
    const activeEmployees = employees.filter((item) => item.estado === "Activo").length;
    const netDeductions = deductions.reduce((total, item) =>
      total + (item.tipo === "Pago" ? -Number(item.cantidad || 0) : Number(item.cantidad || 0)), 0);
    const pendingAdvances = advances.filter((item) => item.estado !== "Saldado")
      .reduce((total, item) => total + Number(item.monto || 0), 0);
    const metrics = [
      ["Empleados activos", activeEmployees, "Personal"],
      ["Contratos activos", contracts.filter((item) => item.estado === "Activo").length, "Contratos"],
      ["Saldo de deudas y pagos", formatCurrency(netDeductions), "Movimientos"],
      ["Adelantos pendientes", formatCurrency(pendingAdvances), "Adelantos"]
    ];
    for (const [label, value, note] of metrics) {
      const card = document.createElement("article");
      card.className = "metric-card";
      card.innerHTML = `<span class="metric-icon">${escapeHtml(note.slice(0, 1))}</span><p>${escapeHtml(label)}</p><strong>${escapeHtml(value)}</strong><small>${escapeHtml(note)}</small>`;
      cards.append(card);
    }
    loading.remove();
    const section = document.createElement("div");
    section.className = "section-heading";
    section.innerHTML = "<div><p class='eyebrow'>Acceso rápido</p><h2>Módulos de trabajo</h2></div>";
    dashboard.append(section);
    const shortcuts = document.createElement("div");
    shortcuts.className = "shortcut-grid";
    for (const id of ["employees", "contracts", "deductions", "attendance_records", "payroll_receipts", "tools_inventory"]) {
      const item = schemas[id];
      const button = document.createElement("button");
      button.type = "button";
      button.className = "shortcut-card";
      button.dataset.module = id;
      button.innerHTML = `<span>${escapeHtml(item.icon)}</span><strong>${escapeHtml(item.title)}</strong><small>Ver registros →</small>`;
      shortcuts.append(button);
    }
    dashboard.append(shortcuts);
  } catch (error) {
    loading.textContent = readableError(error);
    loading.classList.add("notice-error");
  }
}

function formatCurrency(value) {
  return Number(value || 0).toLocaleString("es-NI", { style: "currency", currency: "NIO" });
}

async function exportBackup() {
  try {
    const names = Object.keys(schemas);
    const records = await Promise.all(names.map((name) => loadCollection(name, true)));
    const backup = {
      format: "bendicion-de-dios-firestore-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      collections: Object.fromEntries(names.map((name, index) => [name, records[index]]))
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `bendicion-de-dios-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    showMessage("Respaldo descargado. Guárdalo en un lugar privado.", "success");
  } catch (error) {
    showMessage(readableError(error), "error");
  }
}

function setAuthenticated(user) {
  const checkVersion = ++authCheckVersion;
  if (currentUserId !== (user?.uid || null)) {
    cached.clear();
    currentUserId = user?.uid || null;
    activeModule = "dashboard";
  }
  if (!user) {
    loginView.hidden = false;
    appView.hidden = true;
    setLoginActionsDisabled(false);
    return;
  }

  loginView.hidden = false;
  appView.hidden = true;
  setLoginActionsDisabled(true);
  verifyAdminAccess(user, checkVersion);
}

function setLoginActionsDisabled(disabled) {
  document.querySelector("#login-form button[type='submit']").disabled = disabled;
  document.querySelector("#google-login").disabled = disabled;
}

async function verifyAdminAccess(user, checkVersion) {
  try {
    const adminSnapshot = await getDoc(doc(db, "admins", user.uid));
    if (checkVersion !== authCheckVersion) return;
    if (!adminSnapshot.exists() || adminSnapshot.data().active !== true) {
      loginError.textContent = "Esta cuenta aún no tiene acceso. Solicita al administrador que la autorice.";
      loginError.hidden = false;
      await signOut(auth).catch((error) => {
        loginError.textContent += ` No se pudo cerrar esa sesión: ${readableError(error)}`;
        setLoginActionsDisabled(false);
      });
      return;
    }
    loginError.hidden = true;
    loginView.hidden = true;
    appView.hidden = false;
    document.querySelector("#user-email").textContent = user.email || "Sesión activa";
    buildNavigation();
    renderActiveModule();
  } catch (error) {
    if (checkVersion !== authCheckVersion) return;
    loginError.textContent = `No se pudo verificar tu autorización: ${readableError(error)}`;
    loginError.hidden = false;
    await signOut(auth).catch((signOutError) => {
      loginError.textContent += ` No se pudo cerrar esa sesión: ${readableError(signOutError)}`;
      setLoginActionsDisabled(false);
    });
  }
}

document.querySelector("#login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  loginError.hidden = true;
  setLoginActionsDisabled(true);
  try {
    const data = new FormData(event.currentTarget);
    await signInWithEmailAndPassword(auth, data.get("email"), data.get("password"));
  } catch (error) {
    loginError.textContent = readableError(error);
    loginError.hidden = false;
  } finally {
    if (!auth.currentUser) setLoginActionsDisabled(false);
  }
});

document.querySelector("#google-login").addEventListener("click", async (event) => {
  event.preventDefault();
  loginError.hidden = true;
  setLoginActionsDisabled(true);
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    await signInWithPopup(auth, provider);
  } catch (error) {
    loginError.textContent = readableError(error);
    loginError.hidden = false;
  } finally {
    if (!auth.currentUser) setLoginActionsDisabled(false);
  }
});

document.querySelector("#sign-out").addEventListener("click", () => signOut(auth).catch((error) =>
  showMessage(readableError(error), "error")));
document.querySelector("#add-button").addEventListener("click", async () => {
  try {
    const existing = activeModule === "app_settings" ? (cached.get(activeModule) || []).find((item) => item.id === "global") : null;
    await prepareForm(activeModule, existing?.id || null);
  } catch (error) {
    showMessage(readableError(error), "error");
  }
});
document.querySelector("#print-button").addEventListener("click", () => window.print());
document.querySelector("#export-button").addEventListener("click", exportBackup);
document.querySelector("#dialog-close").addEventListener("click", () => recordDialog.close());
document.querySelector("#dialog-cancel").addEventListener("click", () => recordDialog.close());
recordForm.addEventListener("submit", saveRecord);
recordForm.addEventListener("input", updateComputedFields);
recordForm.addEventListener("change", updateComputedFields);
navigation.addEventListener("click", (event) => {
  const button = event.target.closest("[data-module]");
  if (!button) return;
  activeModule = button.dataset.module;
  renderActiveModule();
});
dashboard.addEventListener("click", (event) => {
  const button = event.target.closest("[data-module]");
  if (!button) return;
  activeModule = button.dataset.module;
  renderActiveModule();
});
moduleView.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  if (button.dataset.action === "edit") await prepareForm(activeModule, button.dataset.id);
  if (button.dataset.action === "delete") await removeRecord(activeModule, button.dataset.id);
});
recordDialog.addEventListener("click", downloadSelectedFile);
moduleView.addEventListener("click", downloadSelectedFile);

async function downloadSelectedFile(event) {
  const button = event.target.closest("[data-file]");
  if (!button) return;
  button.disabled = true;
  try {
    const blob = await getBlob(ref(storage, button.dataset.file));
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = decodeURIComponent(button.dataset.file.split("/").pop());
    link.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  } catch (error) {
    showMessage(readableError(error), "error");
  } finally {
    button.disabled = false;
  }
}

if (!isConfigured()) {
  setupNotice.textContent = "Configura primero las credenciales de Firebase en firebase-config.js. Consulta las instrucciones de web/README.md.";
  setupNotice.hidden = false;
  setLoginActionsDisabled(true);
} else {
  try {
    const firebaseApp = initializeApp(firebaseConfig);
    auth = getAuth(firebaseApp);
    db = getFirestore(firebaseApp);
    storage = getStorage(firebaseApp);
    onAuthStateChanged(auth, (user) => setAuthenticated(user), (error) => {
      loginError.textContent = readableError(error);
      loginError.hidden = false;
    });
  } catch (error) {
    setupNotice.textContent = readableError(error);
    setupNotice.hidden = false;
  }
}
