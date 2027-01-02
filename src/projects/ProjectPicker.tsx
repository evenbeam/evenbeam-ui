import { ChevronDown, Layers, Plus, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useProjects } from '../api/queries';
import type { Project } from '../api/types';
import { t } from '../i18n';
import { PANEL, PANEL_ROW, PanelLine, PanelText } from '../layout/BarPanel';
import { usePopover } from '../layout/usePopover';
import { cn } from '../lib/utils';
import { PageOfProject } from './pageOfProject';
import { useProjectChoice } from './ProjectContext';
import { ProjectSelection } from './selection';

/** The project of every page, next to the mark: search, "All projects", new project. */
export function ProjectPicker() {
  const { selected, select } = useProjectChoice();
  const projects = useProjects();
  const { box, open, setOpen } = usePopover();
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => {
    if (!open) setSearch('');
  }, [open]);

  const all = selected === ProjectSelection.ALL;
  const current = projects.data?.find((project) => project.slug === selected);
  const label = all ? t('All projects') : (current?.name ?? selected ?? t('No project'));
  const term = search.trim().toLowerCase();
  // A project without a role of the user shows on the Projects page only.
  const shown = (projects.data ?? [])
    .filter((project) => project.member)
    .filter((project) => !term || `${project.name} ${project.slug}`.toLowerCase().includes(term))
    .sort((a, b) => Number(b.slug === term) - Number(a.slug === term));
  const choose = (project: string) => {
    select(project);
    const list = project === selected ? null : PageOfProject.listFor(pathname);
    if (list !== null) void navigate(list);
    setOpen(false);
  };

  return (
    <div ref={box} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('Project: {0}', label)}
        title={current?.kind === 'team' ? `${label} · ${t('team {0}', current.team)}` : label}
        className="flex h-9 max-w-full items-center gap-2 rounded-lg px-2 text-sm text-strong transition-colors hover:bg-raised"
      >
        <span className="truncate font-semibold sm:max-w-44">{label}</span>
        <ChevronDown aria-hidden className={cn('size-[13px] shrink-0 text-ink-muted transition-transform duration-200', open && 'rotate-180')} />
      </button>
      {open && (
        <div className={cn(PANEL, 'absolute top-full left-0 mt-2 w-[300px]')}>
          <input
            autoFocus
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('Find a project')}
            aria-label={t('Search projects')}
            className="mb-1.5 h-9 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-primary-500"
          />
          <ul role="listbox" aria-label={t('Projects')} className="max-h-80 overflow-y-auto">
            {shown.map((project) => (
              <li key={project.slug}>
                <button type="button" role="option" aria-selected={project.slug === selected} onClick={() => choose(project.slug)} className={cn(PANEL_ROW, 'min-h-12', project.slug === selected && 'bg-raised')}>
                  <PanelText icon={project.kind === 'team' ? Layers : Users} name={project.name} note={ProjectLine.of(project)} end={t(project.kind === 'personal' ? 'owner' : (project.role ?? ''))} />
                </button>
              </li>
            ))}
            {shown.length === 0 && <li className="px-2.5 py-2 text-sm text-ink-muted">{t('No project matches.')}</li>}
          </ul>
          <PanelLine />
          <button type="button" role="option" aria-selected={all} onClick={() => choose(ProjectSelection.ALL)} className={cn(PANEL_ROW, 'min-h-[38px]', all && 'bg-raised')}>
            <PanelText icon={Layers} name={t('All projects')} />
          </button>
          <Link to={`/projects?new=1&${ProjectSelection.PARAM}=${encodeURIComponent(selected ?? '')}`} onClick={() => setOpen(false)} className={cn(PANEL_ROW, 'min-h-[38px]')}>
            <PanelText icon={Plus} name={t('New project')} />
          </Link>
        </div>
      )}
    </div>
  );
}

/** What is in a project, in a few words. */
class ProjectLine {
  static of(project: Project): string {
    const agents = project.counts?.agents ?? 0;
    const size = agents === 0 ? t('empty') : agents === 1 ? t('1 agent') : t('{0} agents', agents);
    return project.kind === 'personal' ? `${t('personal')} · ${size}` : size;
  }
}
