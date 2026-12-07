// UI profile
export { labelText } from './profile/label-text';
export { defaultProfile, defineProfile, nativeSelect, type UiProfile } from './profile/ui-profile';

// Components and pages
export { Component } from './components/component';
export { Form } from './components/form';
export { Table } from './components/table';
export { Alert } from './components/alert';
export { BasePage } from './pages/base-page';
export { step } from './support/step';

// Project and config
export {
  defineProject,
  type ApiLoginConfig,
  type Credentials,
  type LoginConfig,
  type ProjectDefinition,
  type ProjectInput,
  type UiLoginConfig,
} from './project/define-project';
export { createConfig, type BddPaths } from './project/create-config';

// Auth
export { loginWithApi, loginWithUi, registerAuthSetup } from './auth/login';

// Fixtures
export { authFileFor, createTest, resolveRole, type CoreFixtures } from './fixtures/create-test';
export { withCleanup } from './fixtures/with-cleanup';
export { need } from './fixtures/need';

// API
export { ApiClient, ApiError, type ApiClientOptions, type HttpMethod, type RequestOptions } from './api/api-client';
export { urlPath } from './api/url-path';
