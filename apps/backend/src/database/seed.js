const bcrypt = require('bcryptjs');
const db = require('./connection');
const { seedDefaultRolePermissions } = require('./defaultRolePermissions');
const { USER_ROLES } = require('@pj-02/contracts');

function seedData() {
  const count = db.prepare('SELECT COUNT(*) as count FROM users').get();
  const shouldSeedUsers = count.count === 0;

  if (shouldSeedUsers) {
    // The demo dataset includes accounts with a shared, publicly known password.
    // Never create those accounts implicitly or in a production environment.
    if (process.env.SEED_DEMO_DATA !== 'true' || process.env.NODE_ENV === 'production') {
      throw new Error(
        'Database has no users. Demo data is disabled by default; set SEED_DEMO_DATA=true only for local development.'
      );
    }

    console.warn('Loading demo data with shared credentials; use only in an isolated local environment.');
    console.log('Seeding initial data...');

    const hashedPassword = bcrypt.hashSync('123456', 10);

  // 1. Insert users
  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password, role, avatar) VALUES (?, ?, ?, ?, ?)
  `);

  const users = [
    ['Administrador', 'admin@escola.com', hashedPassword, USER_ROLES.ADMIN, null],
    ['Coordenação', 'coordenacao@escola.com', hashedPassword, USER_ROLES.COORDENACAO, null],
    ['Prof. João Silva', 'professor@escola.com', hashedPassword, USER_ROLES.PROFESSOR, null],
    ['Aluno Exemplo', 'aluno@escola.com', hashedPassword, USER_ROLES.ALUNO, null],
    ['Conta arquivada - responsável', 'responsavel-arquivado@escola.invalid', hashedPassword, USER_ROLES.ARCHIVED, null],
    ['Prof. Maria Oliveira', 'maria.oliveira@escola.com', hashedPassword, USER_ROLES.PROFESSOR, null],
    ['Prof. Carlos Santos', 'carlos.santos@escola.com', hashedPassword, USER_ROLES.PROFESSOR, null],
    ['Prof. Ana Paula Lima', 'ana.lima@escola.com', hashedPassword, USER_ROLES.PROFESSOR, null],
    ['Mariana Costa', 'mariana.costa@escola.com', hashedPassword, USER_ROLES.ALUNO, null],
    ['Lucas Pereira', 'lucas.pereira@escola.com', hashedPassword, USER_ROLES.ALUNO, null],
    ['Beatriz Souza', 'beatriz.souza@escola.com', hashedPassword, USER_ROLES.ALUNO, null],
    ['Gabriel Ferreira', 'gabriel.ferreira@escola.com', hashedPassword, USER_ROLES.ALUNO, null],
    ['Juliana Rocha', 'juliana.rocha@escola.com', hashedPassword, USER_ROLES.ALUNO, null],
    ['Pedro Henrique', 'pedro.henrique@escola.com', hashedPassword, USER_ROLES.ALUNO, null],
    ['Laura Mendes', 'laura.mendes@escola.com', hashedPassword, USER_ROLES.ALUNO, null],
    ['Matheus Almeida', 'matheus.almeida@escola.com', hashedPassword, USER_ROLES.ALUNO, null],
    ['Sofia Ramos', 'sofia.ramos@escola.com', hashedPassword, USER_ROLES.ALUNO, null],
    ['Enzo Barros', 'enzo.barros@escola.com', hashedPassword, USER_ROLES.ALUNO, null],
    ['Conta arquivada - José Costa', 'jose.costa-arquivado@escola.invalid', hashedPassword, USER_ROLES.ARCHIVED, null],
    ['Conta arquivada - Fernanda Lima', 'fernanda.lima-arquivado@escola.invalid', hashedPassword, USER_ROLES.ARCHIVED, null],
    ['Conta arquivada - Ricardo Souza', 'ricardo.souza-arquivado@escola.invalid', hashedPassword, USER_ROLES.ARCHIVED, null],
  ];

  for (const u of users) insertUser.run(...u);
  db.prepare("UPDATE users SET active = 0 WHERE role = 'archived'").run();

  // 2. Insert classes
  const insertClass = db.prepare(`INSERT INTO classes (name, grade, year, period, max_students) VALUES (?, ?, ?, ?, ?)`);
  const classes = [
    ['6º Ano A', '6º Ano', 2026, 'Manhã', 35],
    ['7º Ano B', '7º Ano', 2026, 'Tarde', 38],
    ['8º Ano A', '8º Ano', 2026, 'Manhã', 32],
  ];
  for (const c of classes) insertClass.run(...c);

  // 3. Insert subjects
  const insertSubject = db.prepare(`INSERT INTO subjects (name, code, workload, description) VALUES (?, ?, ?, ?)`);
  const subjects = [
    ['Matemática', 'MAT', 240, 'Aritmética, álgebra e geometria'],
    ['Português', 'POR', 240, 'Língua portuguesa e literatura'],
    ['Ciências', 'CIE', 160, 'Ciências naturais integradas'],
    ['História', 'HIS', 120, 'História geral e do Brasil'],
    ['Geografia', 'GEO', 120, 'Geografia geral e do Brasil'],
    ['Inglês', 'ING', 120, 'Língua inglesa'],
  ];
  for (const s of subjects) insertSubject.run(...s);

  // 4. Insert guardians
  const insertGuardian = db.prepare(`INSERT INTO guardians (user_id, phone, relationship) VALUES (?, ?, ?)`);
  const guardians = [
    [19, '(11) 98765-4321', 'Pai'],
    [20, '(11) 91234-5678', 'Mãe'],
    [21, '(11) 99876-5432', 'Pai'],
  ];
  for (const g of guardians) insertGuardian.run(...g);

  // 5. Insert students (user_id 9-18)
  const insertStudent = db.prepare(`INSERT INTO students (user_id, class_id, enrollment, birth_date, guardian_id) VALUES (?, ?, ?, ?, ?)`);
  const studentsData = [
    [9, 1, '2026001', '2014-03-12', 1],
    [10, 1, '2026002', '2014-07-22', 2],
    [11, 1, '2026003', '2013-11-05', 3],
    [12, 2, '2026004', '2013-05-18', 1],
    [13, 2, '2026005', '2013-09-30', 2],
    [14, 2, '2026006', '2012-12-10', 3],
    [15, 3, '2026007', '2012-04-25', 1],
    [16, 3, '2026008', '2012-08-14', 2],
    [17, 3, '2026009', '2011-10-02', 3],
    [18, 3, '2026010', '2011-06-20', 1],
  ];
  for (const s of studentsData) insertStudent.run(...s);

  // 6. Insert teachers (user_id 3, 6, 7, 8)
  const insertTeacher = db.prepare(`INSERT INTO teachers (user_id, specialization) VALUES (?, ?)`);
  const teachersData = [
    [3, 'Matemática e Física'],
    [6, 'Português e Literatura'],
    [7, 'Ciências Biológicas'],
    [8, 'História e Geografia'],
  ];
  for (const t of teachersData) insertTeacher.run(...t);

  // 7. Link class_subjects
  const insertClassSubject = db.prepare(`INSERT INTO class_subjects (class_id, subject_id, teacher_id) VALUES (?, ?, ?)`);
  const classSubjects = [
    [1, 1, 3], [1, 2, 6], [1, 3, 7], [1, 4, 8], [1, 5, 8], [1, 6, 6],
    [2, 1, 3], [2, 2, 6], [2, 3, 7], [2, 4, 8], [2, 5, 8], [2, 6, 6],
    [3, 1, 3], [3, 2, 6], [3, 3, 7], [3, 4, 8], [3, 5, 8], [3, 6, 6],
  ];
  for (const cs of classSubjects) insertClassSubject.run(...cs);

  // 8. Insert assessments
  const insertAssessment = db.prepare(`
    INSERT INTO assessments (title, type, subject_id, class_id, teacher_id, weight, max_score, due_date, status, description) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const assessments = [
    ['Prova Bimestral de Matemática', 'prova_objetiva', 1, 1, 3, 2, 10, '2026-04-28', 'pendente', 'Conteúdo: frações e decimais'],
    ['Trabalho de Ciências', 'trabalho', 3, 1, 7, 1.5, 10, '2026-04-25', 'pendente', 'Pesquisa sobre ecossistemas'],
    ['Redação', 'prova_discursiva', 2, 2, 6, 2, 10, '2026-04-30', 'pendente', 'Tema: sustentabilidade'],
    ['Avaliação de História', 'prova_objetiva', 4, 3, 8, 2, 10, '2026-05-05', 'pendente', 'Idade Média e Renascimento'],
    ['Atividade de Geografia', 'atividade', 5, 2, 8, 1, 10, '2026-04-20', 'concluida', 'Mapas e coordenadas geográficas'],
    ['Prova de Inglês', 'prova_objetiva', 6, 3, 6, 1.5, 10, '2026-05-02', 'pendente', 'Simple Present e Present Continuous'],
  ];
  for (const a of assessments) insertAssessment.run(...a);

  // 9. Insert grades (notas)
  const insertGrade = db.prepare(`
    INSERT INTO grades (student_id, assessment_id, score, feedback, status, submitted_at, graded_at) 
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const grades = [
    [1, 1, 8.5, 'Bom desempenho', 'aprovado', '2026-04-15', '2026-04-16'],
    [2, 1, 7.0, 'Pode melhorar', 'aprovado', '2026-04-15', '2026-04-16'],
    [3, 1, 9.0, 'Excelente', 'aprovado', '2026-04-15', '2026-04-16'],
    [4, 3, 6.5, 'Revisar gramática', 'aprovado', '2026-04-10', '2026-04-12'],
    [5, 3, 4.0, 'Retomar os principais conceitos', 'reprovado', '2026-04-10', '2026-04-12'],
    [6, 3, 8.0, 'Boa argumentação', 'aprovado', '2026-04-10', '2026-04-12'],
    [6, 5, 7.5, 'OK', 'aprovado', '2026-04-18', '2026-04-19'],
    [7, 4, null, null, 'pendente', null, null],
    [8, 4, null, null, 'pendente', null, null],
    [9, 6, null, null, 'pendente', null, null],
    [10, 6, null, null, 'pendente', null, null],
  ];
  for (const g of grades) insertGrade.run(...g);

  // 10. Insert attendance (últimos 30 dias)
  const insertAttendance = db.prepare(`
    INSERT INTO attendance (student_id, class_id, subject_id, date, status, observation) 
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const statuses = ['presente', 'presente', 'presente', 'ausente', 'presente', 'justificado', 'presente', 'atrasado', 'presente', 'presente'];
  const dates = [];
  const today = new Date();
  for (let i = 0; i < 30; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    if (d.getDay() !== 0 && d.getDay() !== 6) {
      dates.push(d.toISOString().split('T')[0]);
    }
  }

  for (let s = 1; s <= 10; s++) {
    for (let d = 0; d < Math.min(dates.length, 22); d++) {
      const st = statuses[Math.floor(Math.random() * statuses.length)];
      const subj = Math.floor(Math.random() * 6) + 1;
      const cls = s <= 3 ? 1 : (s <= 6 ? 2 : 3);
      insertAttendance.run(s, cls, subj, dates[d], st, st === 'justificado' ? 'Atestado médico apresentado' : null);
    }
  }

  // 11. Insert assignments
  const insertAssignment = db.prepare(`
    INSERT INTO assignments (title, description, subject_id, class_id, teacher_id, due_date, type, status, file_url) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const assignments = [
    ['Lista de Exercícios - Frações', 'Resolver exercícios 1 a 20', 1, 1, 3, '2026-04-30', 'lista', 'aberto', null],
    ['Resumo de Livro', 'Ler e resumir capítulos 1 e 2', 2, 2, 6, '2026-05-03', 'resumo', 'aberto', null],
    ['Experimento - Fotossíntese', 'Registrar observações', 3, 1, 7, '2026-04-26', 'experimento', 'aberto', null],
    ['Linha do Tempo', 'Criar linha do tempo do Brasil Colonial', 4, 3, 8, '2026-05-07', 'trabalho', 'aberto', null],
  ];
  for (const a of assignments) insertAssignment.run(...a);

  // 12. Insert assignment_submissions
  const insertSubmission = db.prepare(`
    INSERT INTO assignment_submissions (assignment_id, student_id, content, file_url, submitted_at, score, feedback, status) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const submissions = [
    [1, 1, 'Exercícios resolvidos', null, '2026-04-22 10:30:00', 9.0, 'Muito bem!', 'avaliado'],
    [1, 2, 'Lista entregue', null, '2026-04-21 14:00:00', 7.5, 'Bom', 'avaliado'],
    [2, 4, 'Resumo do livro', null, '2026-04-20 09:00:00', null, null, 'pendente'],
  ];
  for (const sub of submissions) insertSubmission.run(...sub);

  // 13. Insert announcements
  const insertAnnouncement = db.prepare(`
    INSERT INTO announcements (title, content, author_id, target_role, target_class_id, created_at) 
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const announcements = [
    ['Semana de Provas', 'Semana de avaliações bimestrais de 28/04 a 02/05.', 2, USER_ROLES.ALUNO, null, '2026-04-19 10:00:00'],
    ['Aviso - 6º Ano A', 'Lembrem-se de trazer o material de arte.', 3, USER_ROLES.ALUNO, 1, '2026-04-20 07:30:00'],
    ['Passeio Escolar', 'Passeio ao museu de história natural confirmado.', 2, USER_ROLES.ALUNO, 2, '2026-04-21 09:00:00'],
  ];
  for (const ann of announcements) insertAnnouncement.run(...ann);

  // 14. Insert notifications
  const insertNotification = db.prepare(`
    INSERT INTO notifications (user_id, title, content, type, read, created_at) 
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const notifications = [
    [4, 'Nova nota lançada', 'Sua nota de Matemática foi lançada.', 'grade', 0, '2026-04-16 15:00:00'],
    [4, 'Trabalho pendente', 'Você tem um trabalho de Ciências pendente.', 'assignment', 0, '2026-04-20 08:00:00'],
    [3, 'Nova mensagem', 'Você recebeu uma mensagem da coordenação.', 'message', 1, '2026-04-19 11:00:00'],
    [9, 'Aviso importante', 'Reunião de pais no dia 30/04.', 'announcement', 0, '2026-04-18 08:00:00'],
  ];
  for (const n of notifications) insertNotification.run(...n);

  // 15. Insert messages
  const insertMessage = db.prepare(`
    INSERT INTO messages (sender_id, receiver_id, subject, content, read, created_at) 
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const messages = [
    [2, 3, 'Planejamento Bimestral', 'Por favor, envie o planejamento até sexta.', 1, '2026-04-15 09:00:00'],
    [3, 2, 'Re: Planejamento Bimestral', 'Enviado, obrigado!', 0, '2026-04-15 10:30:00'],
    [4, 3, 'Dúvida sobre prova', 'Professor, qual é o conteúdo da prova?', 0, '2026-04-20 14:00:00'],
    [2, 4, 'Boas vindas', 'Bem-vindo ao novo sistema!', 1, '2026-04-10 08:00:00'],
  ];
  for (const m of messages) insertMessage.run(...m);

  // 16. Insert lesson plans
  const insertLessonPlan = db.prepare(`
    INSERT INTO lesson_plans (teacher_id, subject_id, class_id, period_type, title, objectives, skills, content, methodology, resources, evaluation, observations, date, created_at) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const lessonPlans = [
    [3, 1, 1, 'bimestral', 'Frações Equivalentes', 'Compreender frações equivalentes', 'Raciocínio lógico-matemático', 'Frações, simplificação', 'Aula expositiva e prática', 'Lousa, livro didático', 'Exercícios em sala', null, '2026-04-22', '2026-04-20 10:00:00'],
    [6, 2, 2, 'bimestral', 'Interpretação Textual', 'Desenvolver habilidades de leitura', 'Compreensão leitora', 'Gêneros textuais', 'Leitura compartilhada', 'Textos diversos', 'Produção textual', null, '2026-04-23', '2026-04-21 09:00:00'],
    [7, 3, 1, 'bimestral', 'Ecossistemas', 'Identificar componentes de ecossistemas', 'Observação e análise', 'Cadeia alimentar', 'Aula prática com vídeos', 'Projetor, vídeos educativos', 'Questionário', null, '2026-04-24', '2026-04-22 08:00:00'],
  ];
  for (const lp of lessonPlans) insertLessonPlan.run(...lp);

  // 17. Insert online classes
  const insertOnlineClass = db.prepare(`
    INSERT INTO online_classes (title, subject_id, class_id, teacher_id, scheduled_at, duration, meeting_url, status, description, created_at) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const onlineClasses = [
    ['Aula Online - Matemática', 1, 1, 3, '2026-04-25 10:00:00', 60, 'https://meet.escola.com/mat-6a', 'agendada', 'Revisão para prova', '2026-04-20 08:00:00'],
    ['Aula Online - Português', 2, 2, 6, '2026-04-26 14:00:00', 60, 'https://meet.escola.com/por-7b', 'agendada', 'Discussão sobre redação', '2026-04-21 09:00:00'],
    ['Aula Online - Ciências', 3, 3, 7, '2026-04-24 09:00:00', 45, 'https://meet.escola.com/cie-8a', 'agendada', 'Experimento virtual', '2026-04-22 07:00:00'],
  ];
  for (const oc of onlineClasses) insertOnlineClass.run(...oc);

  // 18. Insert academic records
  const insertRecord = db.prepare(`
    INSERT INTO academic_records (student_id, subject_id, period, descriptive_report, teacher_notes, created_at) 
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const records = [
    [1, 1, '1º Bimestre', 'Aluno demonstra bom raciocínio lógico.', 'Continuar praticando exercícios.', '2026-04-15 10:00:00'],
    [2, 2, '1º Bimestre', 'Boa leitura, precisa melhorar a escrita.', 'Incentivar leitura extra.', '2026-04-15 11:00:00'],
    [4, 3, '1º Bimestre', 'Participa ativamente das aulas práticas.', 'Manter o engajamento.', '2026-04-16 09:00:00'],
  ];
  for (const r of records) insertRecord.run(...r);

  // 19. Insert system settings
  const insertSetting = db.prepare(`
    INSERT OR IGNORE INTO system_settings (setting_key, setting_value, setting_type, description, category) 
    VALUES (?, ?, ?, ?, ?)
  `);
  const settings = [
    ['school_name', 'Escola Municipal de Ensino Fundamental', 'string', 'Nome da escola', 'geral'],
    ['school_email', 'contato@escola.com', 'string', 'Email de contato', 'geral'],
    ['school_phone', '(11) 3456-7890', 'string', 'Telefone de contato', 'geral'],
    ['school_address', 'Rua da Educação, 123 - São Paulo/SP', 'string', 'Endereço da escola', 'geral'],
    ['max_classes_per_student', '8', 'number', 'Número máximo de disciplinas por aluno', 'academico'],
    ['grading_scale', '0-10', 'string', 'Escala de notas', 'academico'],
    ['min_passing_grade', '6.0', 'number', 'Nota mínima para aprovação', 'academico'],
    ['allow_student_registration', 'true', 'boolean', 'Permitir cadastro de alunos', 'cadastro'],
    ['allow_teacher_registration', 'true', 'boolean', 'Permitir cadastro de professores', 'cadastro'],
    ['enable_online_classes', 'true', 'boolean', 'Habilitar aulas online', 'funcionalidades'],
    ['enable_messaging', 'true', 'boolean', 'Habilitar sistema de mensagens', 'funcionalidades'],
    ['enable_announcements', 'true', 'boolean', 'Habilitar avisos', 'funcionalidades'],
    ['enable_grade_management', 'true', 'boolean', 'Habilitar gestão de notas', 'funcionalidades'],
    ['enable_attendance_tracking', 'true', 'boolean', 'Habilitar controle de presença', 'funcionalidades'],
  ];
  for (const s of settings) insertSetting.run(...s);

  // 20. Insert role permissions
  seedDefaultRolePermissions(db);

  console.log('Seed data inserted successfully');
} else {
    console.log('Database already has users, checking settings and permissions...');
    
    // Sempre verificar e inserir configurações e permissões se estiverem vazias
    const settingsCount = db.prepare('SELECT COUNT(*) as count FROM system_settings').get();
    const permissionsCount = db.prepare('SELECT COUNT(*) as count FROM role_permissions').get();
    
    if (settingsCount.count === 0) {
      console.log('Inserting system settings...');
      const insertSetting = db.prepare(`
        INSERT OR IGNORE INTO system_settings (setting_key, setting_value, setting_type, description, category) 
        VALUES (?, ?, ?, ?, ?)
      `);
      const settings = [
        ['school_name', 'Escola Municipal de Ensino Fundamental', 'string', 'Nome da escola', 'geral'],
        ['school_email', 'contato@escola.com', 'string', 'Email de contato', 'geral'],
        ['school_phone', '(11) 3456-7890', 'string', 'Telefone de contato', 'geral'],
        ['school_address', 'Rua da Educação, 123 - São Paulo/SP', 'string', 'Endereço da escola', 'geral'],
        ['max_classes_per_student', '8', 'number', 'Número máximo de disciplinas por aluno', 'academico'],
        ['grading_scale', '0-10', 'string', 'Escala de notas', 'academico'],
        ['min_passing_grade', '6.0', 'number', 'Nota mínima para aprovação', 'academico'],
        ['allow_student_registration', 'true', 'boolean', 'Permitir cadastro de alunos', 'cadastro'],
        ['allow_teacher_registration', 'true', 'boolean', 'Permitir cadastro de professores', 'cadastro'],
        ['enable_online_classes', 'true', 'boolean', 'Habilitar aulas online', 'funcionalidades'],
        ['enable_messaging', 'true', 'boolean', 'Habilitar sistema de mensagens', 'funcionalidades'],
        ['enable_announcements', 'true', 'boolean', 'Habilitar avisos', 'funcionalidades'],
        ['enable_grade_management', 'true', 'boolean', 'Habilitar gestão de notas', 'funcionalidades'],
        ['enable_attendance_tracking', 'true', 'boolean', 'Habilitar controle de presença', 'funcionalidades'],
      ];
      for (const s of settings) insertSetting.run(...s);
      console.log('System settings inserted.');
    }
    
    if (permissionsCount.count === 0) {
      console.log('Inserting role permissions...');
      seedDefaultRolePermissions(db);
      console.log('Role permissions inserted.');
    }
    
    console.log('Seed check complete.');
  }
}

module.exports = { seedData };
