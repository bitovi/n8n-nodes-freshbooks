import { Icon, ICredentialTestRequest, ICredentialType, INodeProperties } from 'n8n-workflow';

export class FreshBooksOAuth2Api implements ICredentialType {
	name = 'freshbooksOAuth2Api';
	displayName = 'FreshBooks OAuth2 API';
	icon: Icon = 'file:freshbooks.svg';
	extends = ['oAuth2Api'];

	properties: INodeProperties[] = [
		{
			displayName: 'Grant Type',
			name: 'grantType',
			type: 'hidden',
			default: 'authorizationCode',
		},
		{
			displayName: 'Authorization URL',
			name: 'authUrl',
			type: 'hidden',
			default: 'https://auth.freshbooks.com/oauth/authorize',
		},
		{
			displayName: 'Access Token URL',
			name: 'accessTokenUrl',
			type: 'hidden',
			default: 'https://api.freshbooks.com/auth/oauth/token',
		},
		{
			displayName: 'Scope',
			name: 'scope',
			type: 'hidden',
			default: [
				'user:billable_items:read',
				'user:clients:read',
				'user:profile:read',
				'user:projects:read',
				'user:time_entries:read',
				'user:time_entries:write',
			].join(' '),
		},
		{
			displayName: 'Auth URI Query Parameters',
			name: 'authQueryParameters',
			type: 'hidden',
			default: 'response_type=code',
		},
		{
			displayName: 'Authentication',
			name: 'authentication',
			type: 'hidden',
			default: 'body',
		},
	];

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.freshbooks.com',
			url: '/auth/api/v1/users/me',
		},
	};
}
