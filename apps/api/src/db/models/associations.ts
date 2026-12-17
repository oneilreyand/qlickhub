import {
  setupAuthAssociations,
  setupWorkspaceAssociations,
  setupTaskAssociations,
  setupQaAssociations,
  setupReleaseAssociations,
  setupNotificationAssociations,
} from './associations/index.js';

function setupAssociations() {
  setupAuthAssociations();
  setupWorkspaceAssociations();
  setupTaskAssociations();
  setupQaAssociations();
  setupReleaseAssociations();
  setupNotificationAssociations();
}

setupAssociations();
