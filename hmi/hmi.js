// HMI page entry (runs in an iframe of the main page, see hmiHost.js).
// Widgets register themselves; a new widget = a new file imported here.
import "./widgets/inputs.js";
import "./widgets/outputs.js";
import "./widgets/shapes.js";
import { start } from "./hmiRuntime.js";
import { startDesigner } from "./hmiDesigner.js";

startDesigner();
start();
