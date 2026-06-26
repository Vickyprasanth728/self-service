import express from "express";
import userRoutes from "../v1/userRoutes.js";
import roleRoutes from "../v1/rolesRoutes.js";
import fPermissionsRoutes from "../v1/fPermissionsRoutes.js";
import terminalRoutes from "../v1/terminalRoutes.js";
import routes from "../v1/dynamicRoutes.js";
import businessRoutes from "../v1/businessRoutes.js";
import dropdownRoutes from "../v1/dropdownRoutes.js";
import authRoutes from "../v1/authRoutes.js";
const app = express();
const router = express.Router();

app.use("/auth", authRoutes);
app.use("/user", userRoutes);
app.use("/role", roleRoutes);
app.use("/fpermissions", fPermissionsRoutes);
app.use("/terminal", terminalRoutes);
app.use("/business",businessRoutes);
app.use("/drop", dropdownRoutes);
app.use("/", routes);

export default router;