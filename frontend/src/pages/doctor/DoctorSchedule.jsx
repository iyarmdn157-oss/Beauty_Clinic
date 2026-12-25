import ScheduleEditor from '../../components/ScheduleEditor';

export default function DoctorSchedule() {
  return (
    <div>
      <div className="page-header"><div><h3 className="font-serif">Jadwal Praktik</h3><p>Atur jam praktik mingguan dan hari libur. Pasien hanya bisa booking pada jam praktik Anda.</p></div></div>
      <ScheduleEditor base="/doctor/schedule" />
    </div>
  );
}
