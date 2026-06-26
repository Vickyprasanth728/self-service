import { CONTROL_SETTINGS, FEATURES } from "../../common/constants/permissions.js";

export { CONTROL_SETTINGS as CONTROL_SETTINGS_PERMISSIONS };
export const CONTROL_SETTINGS_FEATURE = FEATURES.controlSettings;

const auth = (businessPermission) => ({
  feature: CONTROL_SETTINGS_FEATURE,
  businessPermission
});

export const controlSettingsAuth = {
  businessSettings: {
    view: auth(CONTROL_SETTINGS.businessSettings.view),
    edit: auth(CONTROL_SETTINGS.businessSettings.edit)
  },
  sidebar: {
    view: auth(CONTROL_SETTINGS.sidebar.view)
  },
  screen: {
    view: auth(CONTROL_SETTINGS.screen.view),
    edit: auth(CONTROL_SETTINGS.screen.edit)
  },
  flow: {
    view: auth(CONTROL_SETTINGS.flow.view),
    edit: auth(CONTROL_SETTINGS.flow.edit)
  },
  permissions: {
    view: auth(CONTROL_SETTINGS.permissions.view)
  },
  instituteErrorMap: {
    view: auth(CONTROL_SETTINGS.instituteErrorMap.view),
    edit: auth(CONTROL_SETTINGS.instituteErrorMap.edit)
  },
  instituteSidebarSettings: {
    view: auth(CONTROL_SETTINGS.instituteSidebarSettings.view),
    edit: auth(CONTROL_SETTINGS.instituteSidebarSettings.edit)
  }
};
