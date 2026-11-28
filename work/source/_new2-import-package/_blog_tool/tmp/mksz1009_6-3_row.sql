\pset pager off
SELECT locked_row, xids, modes, pids FROM pgrowlocks('t_lock');
