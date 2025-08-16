/* eslint-disable n8n-nodes-base/node-filename-against-convention */
import type {
	DeclarativeRestApiSettings,
	IDataObject,
	IExecutePaginationFunctions,
	INodeExecutionData,
	INodeProperties,
	INodeType,
	INodeTypeDescription,
	NodePropertyTypes,
} from 'n8n-workflow';

import { NodeConnectionType } from 'n8n-workflow';

// Constants
const DEFAULT_DURATION_SECONDS = 28800; // 8 hours
const DEFAULT_PER_PAGE = 100;
const MAX_LIMIT = 250;
const DEFAULT_LIMIT = 50;

enum Resource {
	Client = 'client',
	Project = 'project',
	Service = 'service',
	TimeTracking = 'timeTracking',
	User = 'user',
}

enum Operation {
	List = 'list',
	Get = 'get',
	Create = 'create',
	Update = 'update',
	Delete = 'delete',
}

// Helper functions for routing configuration
function createPaginatedListRouting(url: string) {
	return {
		request: { url },
		send: { paginate: true },
		operations: {
			pagination: handlePagination,
			[Operation.List]: {
				request: { method: 'GET', url },
			},
		} as any,
	};
}

function createTimeTrackingRouting() {
	const baseUrl = '=/timetracking/business/{{$parameter.businessId}}/time_entries';
	return {
		request: { url: baseUrl },
		operations: {
			[Operation.List]: {
				request: { method: 'GET', url: baseUrl },
				send: { paginate: true },
				operations: { pagination: handlePagination },
			},
			[Operation.Get]: {
				request: { method: 'GET', url: `${baseUrl}/{{$parameter.timeEntryId}}` },
			},
			[Operation.Delete]: {
				request: { method: 'DELETE', url: `${baseUrl}/{{$parameter.timeEntryId}}` },
			},
		} as any,
	};
}

// Helper function for time entry body parameters
function createTimeEntryBodyParam(
	displayName: string,
	name: string,
	type: NodePropertyTypes,
	property: string,
	required = true,
	defaultValue: any = '',
): INodeProperties {
	return {
		displayName,
		name,
		type,
		required,
		displayOptions: {
			show: {
				resource: [Resource.TimeTracking],
				operation: [Operation.Create, Operation.Update],
			},
		},
		default: defaultValue,
		description: `${displayName} for this time entry`,
		routing: {
			send: {
				type: 'body',
				property: `time_entry.${property}`,
			},
		},
	};
}

export class FreshBooks implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'FreshBooks',
		icon: 'file:freshbooks.svg',
		name: 'freshbooks',
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["resource"]}}',
		description: 'FreshBooks Node',
		defaults: {
			name: 'FreshBooks',
		},
		// eslint-disable-next-line n8n-nodes-base/node-class-description-inputs-wrong-regular-node
		inputs: [NodeConnectionType.Main],
		// eslint-disable-next-line n8n-nodes-base/node-class-description-outputs-wrong
		outputs: [NodeConnectionType.Main],
		credentials: [
			{
				name: 'freshbooksOAuth2Api',
				required: true,
			},
		],
		requestDefaults: {
			baseURL: 'https://api.freshbooks.com',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
		},
		properties: [
			{
				displayName: 'Business ID',
				name: 'businessId',
				type: 'string',
				required: true,
				displayOptions: {
					show: {
						resource: [Resource.TimeTracking, Resource.Project, Resource.Service],
					},
				},
				default: '',
				description:
					'Your FreshBooks Business ID. You can find this in your FreshBooks account URL or by calling the /auth/api/v1/users/me endpoint.',
				placeholder: 'e.g., 12345',
			},
			{
				displayName: 'Account ID',
				name: 'accountId',
				type: 'string',
				required: true,
				displayOptions: {
					show: {
						resource: [Resource.Client],
					},
				},
				default: '',
				description: 'Your FreshBooks Account ID. This can be found in your account settings.',
				placeholder: 'e.g., eNVq4',
			},
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Client',
						value: Resource.Client,
						routing: createPaginatedListRouting(
							'=/accounting/account/{{$parameter.accountId}}/users/clients',
						),
					},
					{
						name: 'Project',
						value: Resource.Project,
						routing: createPaginatedListRouting(
							'=/comments/business/{{$parameter.businessId}}/projects',
						),
					},
					{
						name: 'Service',
						value: Resource.Service,
						routing: createPaginatedListRouting(
							'=/comments/business/{{$parameter.businessId}}/services',
						),
					},
					{
						name: 'Time Tracking',
						value: Resource.TimeTracking,
						routing: createTimeTrackingRouting(),
					},
					{
						name: 'User',
						value: Resource.User,
					},
				],
				default: 'user',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'List',
						value: Operation.List,
						displayOptions: {
							show: {
								resource: [
									Resource.TimeTracking,
									Resource.Project,
									Resource.Service,
									Resource.Client,
								],
							},
						},
					},
					{
						name: 'Get',
						value: Operation.Get,
						routing: {
							request: {
								url: '={{ $parameter.resource === "user" ? "/auth/api/v1/users/me" : "/timetracking/business/" + $parameter.businessId + "/time_entries/" + $parameter.timeEntryId }}',
							},
						},
						displayOptions: {
							show: {
								resource: [Resource.User, Resource.TimeTracking],
							},
						},
					},
					{
						name: 'Create',
						value: Operation.Create,
						routing: {
							request: {
								method: 'POST',
								url: '=/timetracking/business/{{$parameter.businessId}}/time_entries',
							},
							send: {
								type: 'body',
							},
						},
						displayOptions: {
							show: {
								resource: [Resource.TimeTracking],
							},
						},
					},
					{
						name: 'Update',
						value: Operation.Update,
						routing: {
							request: {
								method: 'PUT',
								url: '=/timetracking/business/{{$parameter.businessId}}/time_entries/{{$parameter.timeEntryId}}',
							},
							send: {
								type: 'body',
							},
						},
						displayOptions: {
							show: {
								resource: [Resource.TimeTracking],
							},
						},
					},
					{
						name: 'Delete',
						value: Operation.Delete,
						displayOptions: {
							show: {
								resource: [Resource.TimeTracking],
							},
						},
					},
				],
				default: 'list',
			},
			{
				displayName: 'Time Entry ID',
				name: 'timeEntryId',
				type: 'string',
				required: true,
				displayOptions: {
					show: {
						resource: [Resource.TimeTracking],
						operation: [Operation.Get, Operation.Update, Operation.Delete],
					},
				},
				default: '',
				description: 'The ID of the time entry',
			},
			{
				displayName: 'Return All',
				description: 'Whether to return all results or only up to a given limit',
				name: 'returnAll',
				type: 'boolean',
				default: false,
				displayOptions: {
					show: {
						operation: [Operation.List],
					},
				},
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				displayOptions: {
					show: {
						operation: [Operation.List],
						returnAll: [false],
					},
				},
				// eslint-disable-next-line n8n-nodes-base/node-param-default-wrong-for-limit
				default: DEFAULT_LIMIT,
				routing: {
					request: {
						qs: {
							per_page: '={{ $value }}',
						},
					},
				},
				description: 'Max number of results to return',
				typeOptions: {
					minValue: 1,
				},
			},
			{
				displayName: 'Client IDs',
				name: 'client_ids',
				type: 'string',
				displayOptions: {
					show: {
						resource: [Resource.Project],
						operation: [Operation.List],
					},
				},
				default: '',
				description: 'Comma-separated list of client IDs to filter projects',
				required: true,
				routing: {
					request: {
						qs: {
							client_ids: '={{ $value }}',
						},
					},
				},
			},
			{
				displayName: 'Active Projects Only',
				name: 'active',
				type: 'boolean',
				displayOptions: {
					show: {
						resource: [Resource.Project],
						operation: [Operation.List],
					},
				},
				default: true,
				description: 'Whether to return only active projects',
				routing: {
					request: {
						qs: {
							active: '={{ $value ? "1" : undefined }}',
						},
					},
				},
			},
			{
				displayName: 'Exclude Completed',
				name: 'complete',
				type: 'boolean',
				displayOptions: {
					show: {
						resource: [Resource.Project],
						operation: [Operation.List],
					},
				},
				default: false,
				description: 'Whether to exclude completed projects',
				routing: {
					request: {
						qs: {
							complete: '={{ $value ? "1" : undefined }}',
						},
					},
				},
			},
			{
				displayName: 'Project ID',
				name: 'project_id',
				type: 'string',
				displayOptions: {
					show: {
						resource: [Resource.Service],
						operation: [Operation.List],
					},
				},
				default: '',
				description: 'Project ID to filter services',
				required: true,
				routing: {
					request: {
						qs: {
							project_id: '={{ $value }}',
						},
					},
				},
			},
			{
				displayName: 'Search Visibility State',
				name: 'vis_state',
				type: 'options',
				displayOptions: {
					show: {
						resource: [Resource.Client],
						operation: [Operation.List],
					},
				},
				options: [
					{
						name: 'Active',
						value: '0',
					},
					{
						name: 'Archived',
						value: '1',
					},
				],
				default: '0',
				description: 'Visibility state of clients to return',
				routing: {
					request: {
						qs: {
							'search[vis_state]': '={{ $value }}',
						},
					},
				},
			},
			{
				displayName: 'Sort Order',
				name: 'sort',
				type: 'options',
				displayOptions: {
					show: {
						resource: [Resource.Client],
						operation: [Operation.List],
					},
				},
				options: [
					{
						name: 'Updated (Newest First)',
						value: 'updated_desc',
					},
					{
						name: 'Updated (Oldest First)',
						value: 'updated_asc',
					},
					{
						name: 'Created (Newest First)',
						value: 'created_desc',
					},
					{
						name: 'Created (Oldest First)',
						value: 'created_asc',
					},
				],
				default: 'updated_desc',
				description: 'Sort order for client results',
				routing: {
					request: {
						qs: {
							sort: '={{ $value }}',
						},
					},
				},
			},
			// Time Entry Parameters
			createTimeEntryBodyParam('Client ID', 'client_id', 'number', 'client_id', true, ''),
			createTimeEntryBodyParam('Project ID', 'project_id', 'number', 'project_id', true, ''),
			createTimeEntryBodyParam('Service ID', 'service_id', 'number', 'service_id', true, ''),
			createTimeEntryBodyParam('Note', 'note', 'string', 'note', true, ''),
			{
				displayName: 'Date',
				name: 'date',
				type: 'dateTime',
				required: true,
				displayOptions: {
					show: {
						resource: [Resource.TimeTracking],
						operation: [Operation.Create, Operation.Update],
					},
				},
				default: '={{ new Date().toISOString().split("T")[0] }}',
				description: 'Date when the time entry started',
				typeOptions: {
					dateTimeDisplayFormat: 'yyyy-MM-dd',
					dateTimeParseFormat: 'yyyy-MM-dd',
					onlyDate: true,
				},
				routing: {
					send: {
						type: 'body',
						property: 'time_entry.started_at',
						value: '={{ $value }}T16:00:00.000Z',
					},
				},
			},
			createTimeEntryBodyParam(
				'Duration',
				'duration',
				'number',
				'duration',
				true,
				DEFAULT_DURATION_SECONDS,
			),
			createTimeEntryBodyParam('Is Logged', 'is_logged', 'boolean', 'is_logged', false, true),
		],
	};
}

function extractDataFromResponse(resource: string, responseJson: any): IDataObject[] {
	switch (resource) {
		case Resource.TimeTracking:
			return responseJson.time_entries || [];
		case Resource.Project:
			return responseJson.projects || [];
		case Resource.Service:
			return responseJson.services || [];
		case Resource.Client:
			return responseJson.response?.result?.clients || [];
		default:
			return [];
	}
}

function hasMorePagesInResponse(resource: string, responseJson: any, currentPage: number): boolean {
	if (resource === Resource.Client && responseJson.response?.result) {
		const result = responseJson.response.result;
		const totalPages = Math.ceil(result.total / result.per_page);
		return currentPage < totalPages;
	}

	if (responseJson.meta) {
		const totalPages = responseJson.meta.pages || 1;
		return currentPage < totalPages;
	}

	return false;
}

async function handlePagination(
	this: IExecutePaginationFunctions,
	resultOptions: DeclarativeRestApiSettings.ResultOptions,
): Promise<INodeExecutionData[]> {
	const aggregatedResult: IDataObject[] = [];
	const returnAll = this.getNodeParameter('returnAll') as boolean;
	const limit = returnAll ? MAX_LIMIT : (this.getNodeParameter('limit') as number);
	const resource = this.getNodeParameter('resource') as string;

	// Initialize request options
	resultOptions.options ??= {};
	resultOptions.options.qs ??= {};

	if (!returnAll) {
		resultOptions.maxResults = limit;
	} else {
		// Use default per_page for all resources when returning all
		resultOptions.options.qs.per_page = DEFAULT_PER_PAGE.toString();
	}

	let currentPage = 1;
	let shouldContinue = true;

	while (shouldContinue) {
		resultOptions.options.qs.page = currentPage.toString();
		const responseData = await this.makeRoutingRequest(resultOptions);

		for (const page of responseData) {
			const currentData = extractDataFromResponse(resource, page.json);
			aggregatedResult.push(...currentData);

			const hasMorePages = hasMorePagesInResponse(resource, page.json, currentPage);
			const withinLimit = returnAll || aggregatedResult.length < limit;

			shouldContinue = hasMorePages && withinLimit;
		}

		currentPage++;
	}

	const finalResults = returnAll ? aggregatedResult : aggregatedResult.slice(0, limit);
	return finalResults.map((item) => ({ json: item }));
}
