import { useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import PageHeading from '../../components/ui/PageHeading.jsx';
import AccessibleDialog from '../../components/ui/AccessibleDialog.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import { showToast } from '../../features/app/ui/toast/toastSlice.js';
import {
  createEmployee,
  getEmployee,
  listEmployees,
  setEmployeeStatus,
  updateEmployee,
} from '../../api/employees.api.js';
import EmployeeDialog from './EmployeeDialog.jsx';

const errorKeyFromStatus = (status) => {
  if (status === 400) return 'badRequest';
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'notFound';
  if (status === 409) return 'conflict';
  if (status >= 500) return 'server';
  return 'network';
};

function Employees({ staticData }) {
  const dispatch = useDispatch();
  const language = useSelector((state) => state.lang.current);
  const dir = useSelector((state) => state.lang.dir);
  const locale = language === 'ar' ? 'ar-SA' : 'en-US';
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [dialog, setDialog] = useState(null);
  const [statusConfirmation, setStatusConfirmation] = useState(null);
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusError, setStatusError] = useState('');
  const statusBusyRef = useRef(false);
  const listController = useRef(null);
  const detailController = useRef(null);

  const loadEmployees = useCallback(async () => {
    listController.current?.abort();
    const controller = new AbortController();
    listController.current = controller;
    setEmployees([]);
    setLoading(true);
    setListError('');

    try {
      const response = await listEmployees({ signal: controller.signal });
      if (controller.signal.aborted) return;
      if (response?.success !== true || !Array.isArray(response.data?.employees)) {
        throw new Error('Invalid employee list response');
      }
      setEmployees(response.data.employees);
    } catch (error) {
      if (!controller.signal.aborted) {
        setEmployees([]);
        setListError(errorKeyFromStatus(error.response?.status));
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadEmployees();
    }, 0);

    return () => {
      window.clearTimeout(timer);
      listController.current?.abort();
      detailController.current?.abort();
    };
  }, [loadEmployees]);

  const closeDetails = () => {
    detailController.current?.abort();
    setDialog(null);
  };

  const loadEmployeeDetails = async (employeeId) => {
    detailController.current?.abort();
    const controller = new AbortController();
    detailController.current = controller;
    setDialog({
      mode: 'details',
      employeeId,
      employee: null,
      loading: true,
      error: '',
    });

    try {
      const response = await getEmployee(employeeId, { signal: controller.signal });
      if (controller.signal.aborted) return;
      if (
        response?.success !== true ||
        response.data?.employee?._id !== employeeId
      ) {
        throw new Error('Invalid employee details response');
      }
      setDialog((current) => current?.employeeId === employeeId
        ? { ...current, employee: response.data.employee, loading: false, error: '' }
        : current);
    } catch (error) {
      if (!controller.signal.aborted) {
        setDialog((current) => current?.employeeId === employeeId
          ? {
              ...current,
              employee: null,
              loading: false,
              error: errorKeyFromStatus(error.response?.status),
            }
          : current);
      }
    }
  };

  const openDetails = (employeeId) => {
    void loadEmployeeDetails(employeeId);
  };

  const retryDetails = () => {
    if (dialog?.employeeId) void loadEmployeeDetails(dialog.employeeId);
  };

  const saveEmployee = async (payload) => {
    const response = dialog.mode === 'create'
      ? await createEmployee(payload)
      : await updateEmployee(dialog.employeeId, payload);
    if (response?.success !== true || !response.data?.employee?._id) {
      throw new Error('Invalid employee save response');
    }
    return response.data.employee;
  };

  const handleEmployeeSaved = (employee, mode) => {
    if (mode === 'create') {
      void loadEmployees();
      dispatch(showToast({ message: staticData.feedback.created, severity: 'success' }));
    } else {
      setEmployees((current) => current.map((item) =>
        item._id === employee._id ? employee : item));
      dispatch(showToast({ message: staticData.feedback.updated, severity: 'success' }));
    }
    setDialog(null);
  };

  const confirmStatusChange = async () => {
    if (!statusConfirmation || statusBusyRef.current) return;
    statusBusyRef.current = true;
    setStatusBusy(true);
    setStatusError('');
    try {
      const response = await setEmployeeStatus(
        statusConfirmation.employee._id,
        statusConfirmation.isActive,
      );
      const updatedEmployee = response?.data?.employee;
      if (
        response?.success !== true ||
        updatedEmployee?._id !== statusConfirmation.employee._id ||
        updatedEmployee.isActive !== statusConfirmation.isActive
      ) {
        throw new Error('Invalid employee status response');
      }
      setEmployees((current) => current.map((employee) =>
        employee._id === updatedEmployee._id ? updatedEmployee : employee));
      dispatch(showToast({
        message: statusConfirmation.isActive
          ? staticData.feedback.activated
          : staticData.feedback.deactivated,
        severity: 'success',
      }));
      setStatusConfirmation(null);
    } catch (error) {
      setStatusError(errorKeyFromStatus(error.response?.status));
      await loadEmployees();
    } finally {
      statusBusyRef.current = false;
      setStatusBusy(false);
    }
  };

  return (
    <div className="space-y-6" dir={dir}>
      <PageHeading
        eyebrow={staticData.eyebrow}
        title={staticData.title}
        subtitle={staticData.subtitle}
        action={(
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void loadEmployees()}
              disabled={loading}
              className="rounded-xl border border-border bg-bg-card px-4 py-2.5 text-sm font-semibold text-text-secondary hover:bg-bg-hover disabled:opacity-50"
            >
              {staticData.refresh}
            </button>
            <button
              type="button"
              onClick={() => setDialog({ mode: 'create', employeeId: null })}
              className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-text-inverse hover:bg-primary-hover"
            >
              {staticData.create}
            </button>
          </div>
        )}
      />

      {loading && (
        <p className="rounded-2xl border border-border bg-bg-card p-8 text-center text-sm text-text-secondary" role="status">
          {staticData.loading}
        </p>
      )}
      {listError && !loading && (
        <div className="rounded-2xl border border-danger/30 bg-danger/5 p-6" role="alert">
          <p className="text-sm text-danger">{staticData.errors[listError]}</p>
          <button
            type="button"
            onClick={() => void loadEmployees()}
            className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-text-inverse"
          >
            {staticData.refresh}
          </button>
        </div>
      )}
      {!loading && !listError && employees.length === 0 && (
        <p className="rounded-2xl border border-dashed border-border bg-bg-card p-8 text-center text-sm text-text-secondary">
          {staticData.empty}
        </p>
      )}
      {!loading && !listError && employees.length > 0 && (
        <section className="grid gap-4 xl:grid-cols-2" aria-label={staticData.title}>
          {employees.map((employee) => (
            <article key={employee._id} className="rounded-2xl border border-border bg-bg-card p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-bold text-text-primary">{employee.name}</h2>
                  <p className="mt-1 break-all text-sm text-text-secondary">{employee.email}</p>
                </div>
                <StatusBadge
                  status={{
                    key: employee.isActive ? 'active' : 'inactive',
                    label: employee.isActive ? staticData.status.active : staticData.status.inactive,
                  }}
                />
              </div>
              <dl className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-text-muted">{staticData.fields.phone}</dt>
                  <dd className="mt-1 break-words text-sm text-text-primary">{employee.phone || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-text-muted">{staticData.fields.role}</dt>
                  <dd className="mt-1 text-sm text-text-primary">
                    {staticData.roles[employee.role] || employee.role}
                  </dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => openDetails(employee._id)}
                  className="rounded-lg border border-border px-3 py-2 text-sm font-semibold text-text-secondary hover:bg-bg-hover"
                >
                  {staticData.actions.details}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatusError('');
                    setStatusConfirmation({
                      employee,
                      isActive: !employee.isActive,
                    });
                  }}
                  disabled={statusBusy}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50 ${
                    employee.isActive
                      ? 'border border-danger/30 text-danger hover:bg-danger/5'
                      : 'bg-primary text-text-inverse hover:bg-primary-hover'
                  }`}
                >
                  {employee.isActive ? staticData.actions.deactivate : staticData.actions.activate}
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {dialog && (
        <EmployeeDialog
          key={`${dialog.mode}:${dialog.employeeId || 'new'}`}
          mode={dialog.mode}
          employee={dialog.employee}
          loading={dialog.loading}
          loadError={dialog.error ? staticData.errors[dialog.error] : ''}
          onRetry={retryDetails}
          onClose={closeDetails}
          onEdit={() => setDialog((current) => ({
            ...current,
            mode: 'edit',
            error: '',
          }))}
          onSave={saveEmployee}
          onSaved={handleEmployeeSaved}
          messages={staticData}
          locale={locale}
        />
      )}

      {statusConfirmation && (
        <AccessibleDialog
          labelledBy="employee-status-title"
          onClose={() => {
            if (!statusBusy) setStatusConfirmation(null);
          }}
        >
          <div className="p-5 sm:p-7" dir={dir}>
            <h2 id="employee-status-title" className="text-xl font-black text-text-primary">
              {statusConfirmation.isActive
                ? staticData.confirmation.activateTitle
                : staticData.confirmation.deactivateTitle}
            </h2>
            <p className="mt-3 text-sm leading-6 text-text-secondary">
              {statusConfirmation.isActive
                ? staticData.confirmation.activateMessage
                : staticData.confirmation.deactivateMessage}
              {' '}
              <strong className="text-text-primary">{statusConfirmation.employee.name}</strong>
            </p>
            {statusError && (
              <p className="mt-3 text-sm text-danger" role="alert">
                {staticData.errors[statusError]}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => setStatusConfirmation(null)}
                disabled={statusBusy}
                className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-text-secondary disabled:opacity-50"
              >
                {staticData.confirmation.cancel}
              </button>
              <button
                type="button"
                onClick={() => void confirmStatusChange()}
                disabled={statusBusy}
                className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-text-inverse disabled:opacity-50"
              >
                {statusBusy
                  ? staticData.confirmation.saving
                  : statusConfirmation.isActive
                    ? staticData.confirmation.confirmActivate
                    : staticData.confirmation.confirmDeactivate}
              </button>
            </div>
          </div>
        </AccessibleDialog>
      )}
    </div>
  );
}

export default Employees;
