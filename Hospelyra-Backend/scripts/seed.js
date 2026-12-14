import "dotenv/config";
import mongoose from "mongoose";
import { assertSafeSeedTarget, SeedSafetyError } from "./seedSafety.js";

const SEED_PASSWORD = "Hospelyra@123";

const ids = {
  users: {
    superAdmin: "660000000000000000000001",
    platformAdmin: "660000000000000000000002",
    hospital: "660000000000000000000003",
    emptyHospital: "660000000000000000000004",
    pendingHospital: "660000000000000000000005",
    rejectedHospital: "660000000000000000000006",
  },
  hospitals: {
    main: "670000000000000000000001",
    empty: "670000000000000000000002",
    pending: "670000000000000000000003",
    rejected: "670000000000000000000004",
  },
  employees: {
    admin: "680000000000000000000001",
    supervisor: "680000000000000000000002",
    receptionist: "680000000000000000000003",
    doctorOne: "680000000000000000000004",
    doctorTwo: "680000000000000000000005",
    emptyHospitalReceptionist: "680000000000000000000006",
  },
  patients: Array.from(
    { length: 12 },
    (_value, index) => `6900000000000000000000${String(index + 1).padStart(2, "0")}`
  ),
  plans: {
    starter: "6a0000000000000000000001",
    clinic: "6a0000000000000000000002",
    complete: "6a0000000000000000000003",
    legacy: "6a0000000000000000000004",
  },
  subscriptions: {
    active: "6b0000000000000000000001",
    pending: "6b0000000000000000000002",
    expired: "6b0000000000000000000003",
    cancelled: "6b0000000000000000000004",
  },
  sessions: Array.from(
    { length: 16 },
    (_value, index) => `6c000000000000000000${String(index + 1).padStart(4, "0")}`
  ),
};

const features = [
  "employeeManagement",
  "patientManagement",
  "sessionManagement",
];

const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);
const idString = (value) => value?.toString();

const saveSeedRecord = async (Model, id, fields, identityFields) => {
  let record = await Model.findById(id);
  if (record) {
    for (const field of identityFields) {
      if (idString(record[field]) !== idString(fields[field])) {
        throw new Error(`Seed identity conflict in ${Model.modelName}.${field}.`);
      }
    }
    record.set(fields);
  } else {
    record = new Model({ _id: id, ...fields });
  }

  await record.save();
  return record;
};

const userSeeds = [
  {
    id: ids.users.superAdmin,
    username: "Hospelyra Super Admin",
    email: "seed.superadmin@example.com",
    role: "superAdmin",
    isVerified: true,
    isActive: true,
    phone: "+1-202-555-0101",
  },
  {
    id: ids.users.platformAdmin,
    username: "Hospelyra Platform Admin",
    email: "seed.platformadmin@example.com",
    role: "platformAdmin",
    isVerified: true,
    isActive: true,
    phone: "+1-202-555-0102",
  },
  {
    id: ids.users.hospital,
    username: "Cedar Grove Hospital",
    email: "seed.hospital@example.com",
    role: "hospitalAccount",
    isVerified: true,
    isActive: true,
    phone: "+20-2-5550-1000",
  },
  {
    id: ids.users.emptyHospital,
    username: "Harborview Medical Center",
    email: "seed.empty-hospital@example.com",
    role: "hospitalAccount",
    isVerified: true,
    isActive: true,
    phone: "+20-2-5550-2000",
  },
  {
    id: ids.users.pendingHospital,
    username: "Pending Hospital Applicant",
    email: "seed.pending-hospital@example.com",
    role: "hospitalAccount",
    isVerified: false,
    isActive: false,
    phone: "+20-2-5550-3000",
  },
  {
    id: ids.users.rejectedHospital,
    username: "Rejected Hospital Applicant",
    email: "seed.rejected-hospital@example.com",
    role: "hospitalAccount",
    isVerified: false,
    isActive: false,
    phone: "+20-2-5550-4000",
  },
];

const hospitalSeeds = [
  {
    id: ids.hospitals.main,
    userId: ids.users.hospital,
    name: "Cedar Grove Children's Hospital",
    hospitalCode: "HSP-A10000000001",
    country: "Egypt",
    city: "Cairo",
    street: "18 Nile Garden Road",
    phone: "+20-2-5550-1000",
    email: "contact@cedargrove.example.com",
    manager: {
      name: "Mariam Hassan",
      email: "mariam.hassan@cedargrove.example.com",
      phone: "+20-10-5550-1001",
      nationalId: "DEV-CEDAR-MANAGER-01",
    },
    status: "approved",
  },
  {
    id: ids.hospitals.empty,
    userId: ids.users.emptyHospital,
    name: "Harborview Medical Center",
    hospitalCode: "HSP-B20000000002",
    country: "Egypt",
    city: "Alexandria",
    street: "42 Corniche Avenue",
    phone: "+20-3-5550-2000",
    email: "contact@harborview.example.com",
    manager: {
      name: "Omar Nabil",
      email: "omar.nabil@harborview.example.com",
      phone: "+20-10-5550-2001",
      nationalId: "DEV-HARBOR-MANAGER-02",
    },
    status: "approved",
  },
  {
    id: ids.hospitals.pending,
    userId: ids.users.pendingHospital,
    name: "Meadowlands Family Clinic",
    hospitalCode: "HSP-C30000000003",
    country: "Egypt",
    city: "Giza",
    street: "7 Orchard Street",
    phone: "+20-2-5550-3000",
    email: "contact@meadowlands.example.com",
    manager: {
      name: "Salma Farouk",
      email: "salma.farouk@meadowlands.example.com",
      phone: "+20-10-5550-3001",
      nationalId: "DEV-MEADOW-MANAGER-03",
    },
    status: "pending",
  },
  {
    id: ids.hospitals.rejected,
    userId: ids.users.rejectedHospital,
    name: "Riverside Wellness Clinic",
    hospitalCode: "HSP-D40000000004",
    country: "Egypt",
    city: "Tanta",
    street: "25 Market Lane",
    phone: "+20-40-5550-4000",
    email: "contact@riverside.example.com",
    manager: {
      name: "Youssef Adel",
      email: "youssef.adel@riverside.example.com",
      phone: "+20-10-5550-4001",
      nationalId: "DEV-RIVER-MANAGER-04",
    },
    status: "rejected",
  },
];

const employeeSeeds = [
  {
    id: ids.employees.admin,
    name: "Nour El-Sayed",
    email: "seed.admin@example.com",
    role: "admin",
    phone: "+20-10-5551-1001",
    hospitalId: ids.hospitals.main,
  },
  {
    id: ids.employees.supervisor,
    name: "Karim Mahmoud",
    email: "seed.supervisor@example.com",
    role: "supervisor",
    phone: "+20-10-5551-1002",
    hospitalId: ids.hospitals.main,
  },
  {
    id: ids.employees.receptionist,
    name: "Laila Mostafa",
    email: "seed.receptionist@example.com",
    role: "receptionist",
    phone: "+20-10-5551-1003",
    hospitalId: ids.hospitals.main,
  },
  {
    id: ids.employees.doctorOne,
    name: "Dr. Amira Fawzy",
    email: "seed.doctor.one@example.com",
    role: "doctor",
    phone: "+20-10-5551-1004",
    hospitalId: ids.hospitals.main,
  },
  {
    id: ids.employees.doctorTwo,
    name: "Dr. Tarek Saleh",
    email: "seed.doctor.two@example.com",
    role: "doctor",
    phone: "+20-10-5551-1005",
    hospitalId: ids.hospitals.main,
  },
  {
    id: ids.employees.emptyHospitalReceptionist,
    name: "Mina George",
    email: "seed.empty-receptionist@example.com",
    role: "receptionist",
    phone: "+20-10-5551-2001",
    hospitalId: ids.hospitals.empty,
  },
];

const patientNames = [
  ["Adam Samir", "male"],
  ["Lina Hany", "female"],
  ["Ziad Mostafa", "male"],
  ["Farida Ashraf", "female"],
  ["Yassin Tamer", "male"],
  ["Malak Rami", "female"],
  ["Omar Sherif", "male"],
  ["Jana Wael", "female"],
  ["Khaled Emad", "male"],
  ["Nadia Hossam", "female"],
  ["Seif Medhat", "male"],
  ["Dina Ayman", "female"],
];

const patientSeeds = patientNames.map(([name, gender], index) => ({
  id: ids.patients[index],
  name,
  email: index === 10 ? undefined : `patient.${String(index + 1).padStart(2, "0")}@example.com`,
  phone: `+20-10-5552-${String(1000 + index).slice(-4)}`,
  guardianName: `${name.split(" ")[0]} ${index % 2 ? "Hassan" : "Mahmoud"}`,
  guardianPhone: `+20-11-5552-${String(2000 + index).slice(-4)}`,
  guardianRelationship: index % 3 === 0 ? "Parent" : index % 3 === 1 ? "Mother" : "Father",
  dateOfBirth: new Date(Date.UTC(2012 + (index % 8), index % 12, 4 + index)),
  gender,
  address: `${10 + index} Garden District, Cairo`,
  hospitalId: ids.hospitals.main,
}));

const planSeeds = [
  {
    id: ids.plans.starter,
    name: "Seed Starter",
    description: "Basic employee tools for a small clinic.",
    price: 0,
    duration: 30,
    durationUnit: "day",
    isFree: true,
    features: ["employeeManagement"],
    isActive: true,
  },
  {
    id: ids.plans.clinic,
    name: "Seed Clinic",
    description: "Employee and patient management for growing practices.",
    price: 650,
    duration: 1,
    durationUnit: "month",
    isFree: false,
    features: ["employeeManagement", "patientManagement"],
    isActive: true,
  },
  {
    id: ids.plans.complete,
    name: "Seed Complete",
    description: "All currently registered Hospelyra management features.",
    price: 1500,
    duration: 1,
    durationUnit: "month",
    isFree: false,
    features,
    isActive: true,
  },
  {
    id: ids.plans.legacy,
    name: "Seed Legacy",
    description: "Inactive plan retained for status and history views.",
    price: 900,
    duration: 1,
    durationUnit: "month",
    isFree: false,
    features,
    isActive: false,
  },
];

const subscriptionSeeds = (now) => [
  {
    id: ids.subscriptions.active,
    hospitalId: ids.hospitals.main,
    planId: ids.plans.complete,
    status: "active",
    startDate: daysFromNow(-12),
    endDate: daysFromNow(18),
  },
  {
    id: ids.subscriptions.pending,
    hospitalId: ids.hospitals.empty,
    planId: ids.plans.starter,
    status: "pending",
    startDate: now,
    endDate: daysFromNow(30),
  },
  {
    id: ids.subscriptions.expired,
    hospitalId: ids.hospitals.pending,
    planId: ids.plans.clinic,
    status: "expired",
    startDate: daysFromNow(-90),
    endDate: daysFromNow(-60),
  },
  {
    id: ids.subscriptions.cancelled,
    hospitalId: ids.hospitals.rejected,
    planId: ids.plans.starter,
    status: "cancelled",
    startDate: daysFromNow(-20),
    endDate: daysFromNow(10),
  },
];

const sessionDefinitions = [
  { status: "requested", patient: 0, serviceType: "consultation", notes: "Initial assessment requested." },
  { status: "requested", patient: 1, serviceType: "treatment", notes: "Please review recurring symptoms." },
  { status: "requested", patient: 2, serviceType: "followUp", notes: "Follow-up requested by guardian." },
  { status: "requested", patient: 3, serviceType: "consultation", notes: "New patient consultation." },
  { status: "approved", patient: 4, doctor: "doctorOne", offset: 2, type: "online", serviceType: "consultation" },
  { status: "approved", patient: 5, doctor: "doctorTwo", offset: 4, type: "offline", serviceType: "treatment" },
  { status: "approved", patient: 6, doctor: "doctorOne", offset: 7, type: "online", serviceType: "followUp" },
  { status: "approved", patient: 7, doctor: "doctorTwo", offset: 10, type: "offline", serviceType: "consultation" },
  { status: "completed", patient: 0, doctor: "doctorOne", offset: -3, type: "offline", serviceType: "treatment", medicalNotes: "Treatment completed; follow-up in two weeks." },
  { status: "completed", patient: 2, doctor: "doctorTwo", offset: -6, type: "online", serviceType: "followUp", medicalNotes: "Symptoms improved; continue current care plan." },
  { status: "completed", patient: 8, doctor: "doctorOne", offset: -9, type: "offline", serviceType: "consultation", medicalNotes: "Routine consultation completed." },
  { status: "completed", patient: 9, doctor: "doctorTwo", offset: -12, type: "online", serviceType: "treatment", medicalNotes: "Care plan reviewed with guardian." },
  { status: "rejected", patient: 10, doctor: "doctorOne", offset: -2, type: "online", serviceType: "consultation", notes: "Request declined; duplicate booking." },
  { status: "rejected", patient: 11, doctor: "doctorTwo", offset: -5, type: "offline", serviceType: "followUp", notes: "Requested slot was unavailable." },
  { status: "cancelled", patient: 3, doctor: "doctorOne", offset: 3, type: "offline", serviceType: "consultation", notes: "Cancelled by the requesting employee." },
  { status: "cancelled", patient: 6, doctor: "doctorTwo", offset: 5, type: "online", serviceType: "followUp", notes: "Cancelled by the assigned doctor." },
];

const sessionSeeds = sessionDefinitions.map((definition, index) => {
  const isReviewed = ["approved", "completed", "rejected"].includes(definition.status);
  const doctorId = definition.doctor ? ids.employees[definition.doctor] : undefined;
  return {
    id: ids.sessions[index],
    hospitalId: ids.hospitals.main,
    patientId: ids.patients[definition.patient],
    createdBy: ids.employees.receptionist,
    reviewedBy: isReviewed ? ids.employees.supervisor : undefined,
    doctorId,
    date: definition.offset === undefined ? undefined : daysFromNow(definition.offset),
    type: definition.type,
    serviceType: definition.serviceType,
    status: definition.status,
    meetingLink: definition.type === "online" ? "https://meet.example.com/seed-session" : undefined,
    notes: definition.notes,
    medicalNotes: definition.medicalNotes,
  };
});

const verifySeedCollections = async (models) => {
  const [users, hospitals, employees, plans, subscriptions, patients, sessions] = await Promise.all([
    models.User.countDocuments({ _id: { $in: userSeeds.map(({ id }) => id) } }),
    models.Hospital.countDocuments({ _id: { $in: hospitalSeeds.map(({ id }) => id) } }),
    models.Employee.countDocuments({ _id: { $in: employeeSeeds.map(({ id }) => id) } }),
    models.Plan.countDocuments({ _id: { $in: planSeeds.map(({ id }) => id) } }),
    models.Subscription.countDocuments({ _id: { $in: Object.values(ids.subscriptions) } }),
    models.Patient.countDocuments({ _id: { $in: patientSeeds.map(({ id }) => id) } }),
    models.Session.countDocuments({ _id: { $in: sessionSeeds.map(({ id }) => id) } }),
  ]);
  const counts = {
    User: users,
    Hospital: hospitals,
    Employee: employees,
    Plan: plans,
    Subscription: subscriptions,
    Patient: patients,
    Session: sessions,
  };
  const expected = {
    User: userSeeds.length,
    Hospital: hospitalSeeds.length,
    Employee: employeeSeeds.length,
    Plan: planSeeds.length,
    Subscription: subscriptionSeeds(new Date()).length,
    Patient: patientSeeds.length,
    Session: sessionSeeds.length,
  };
  for (const [collection, expectedCount] of Object.entries(expected)) {
    if (counts[collection] !== expectedCount) {
      throw new Error(`Seed verification failed for ${collection}.`);
    }
  }
  return counts;
};

const seed = async () => {
  assertSafeSeedTarget(process.env);

  const [
    { default: User },
    { default: Hospital },
    { default: Employee },
    { default: Patient },
    { default: Plan },
    { default: Subscription },
    { default: Session },
  ] = await Promise.all([
    import("../models/User.model.js"),
    import("../models/Hospital.model.js"),
    import("../models/Employee.model.js"),
    import("../models/Patient.model.js"),
    import("../models/Plan.model.js"),
    import("../models/Subscription.model.js"),
    import("../models/Session.model.js"),
  ]);
  const models = { User, Hospital, Employee, Patient, Plan, Subscription, Session };

  await mongoose.connect(process.env.MONGO_URL);
  await Promise.all(Object.values(models).map((Model) => Model.init()));

  for (const user of userSeeds) {
    await saveSeedRecord(User, user.id, {
      username: user.username,
      email: user.email,
      password: SEED_PASSWORD,
      phone: user.phone,
      role: user.role,
      isVerified: user.isVerified,
      isActive: user.isActive,
    }, ["email", "role"]);
  }

  for (const hospital of hospitalSeeds) {
    const { id, ...fields } = hospital;
    await saveSeedRecord(Hospital, id, fields, ["hospitalCode", "userId"]);
  }

  for (const employee of employeeSeeds) {
    const { id, ...fields } = employee;
    await saveSeedRecord(Employee, id, {
      ...fields,
      password: SEED_PASSWORD,
      isActive: true,
    }, ["email", "hospitalId"]);
  }

  for (const plan of planSeeds) {
    const { id, ...fields } = plan;
    await saveSeedRecord(Plan, id, fields, ["name"]);
  }

  const now = new Date();
  for (const subscription of subscriptionSeeds(now)) {
    const { id, ...fields } = subscription;
    await saveSeedRecord(Subscription, id, fields, ["hospitalId", "planId"]);
  }

  for (const patient of patientSeeds) {
    const { id, ...fields } = patient;
    await saveSeedRecord(Patient, id, fields, ["name", "hospitalId"]);
  }

  for (const session of sessionSeeds) {
    const { id, ...fields } = session;
    await saveSeedRecord(Session, id, fields, ["hospitalId", "patientId", "createdBy"]);
  }

  return verifySeedCollections(models);
};

try {
  const counts = await seed();
  console.log("Development seed completed. Seeded record counts:", JSON.stringify(counts));
} catch (error) {
  if (error instanceof SeedSafetyError) {
    console.error(error.message);
  } else {
    console.error(`Development seed failed (${error?.name || "Error"}).`);
    if (error?.name === "ValidationError") {
      console.error("Invalid model fields:", Object.keys(error.errors || {}).join(", "));
    }
  }
  process.exitCode = 1;
} finally {
  if (mongoose.connection.readyState !== 0) {
    try {
      await mongoose.disconnect();
    } catch (error) {
      console.error(`Could not close the MongoDB connection (${error?.name || "Error"}).`);
      process.exitCode = 1;
    }
  }
}
