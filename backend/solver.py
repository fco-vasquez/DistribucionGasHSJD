from datetime import datetime
from models import Tecnico, Pabellon, Historico, db

class SolverAsignacion:
    def __init__(self, tecnicos, pabellones, dias, locks=None):
        """
        Inicializa el solver con técnicos, pabellones y días.
        
        Args:
            tecnicos: Lista de objetos Tecnico
            pabellones: Lista de objetos Pabellon
            dias: Lista de días (ej: ["Lunes", "Martes", ...])
            locks: Dict con asignaciones bloqueadas {dia: {pabellon: [tecnicos]}}
        """
        self.tecnicos = tecnicos
        self.pabellones = pabellones
        self.dias = dias
        self.locks = locks or {}
        self.solucion = {}
        self.asignaciones_por_tecnico = {t.Rut: [] for t in tecnicos}
        
    def obtener_cupos_por_pabellon(self):
        """
        Define los cupos obligatorios por pabellón.
        P1 = 2 técnicos (obligatorio)
        Resto = distribuir equitativamente
        """
        cupos = {}
        total_tecnicos = len(self.tecnicos)
        num_pabellones = len(self.pabellones)
        
        if num_pabellones == 0:
            return cupos
        
        # Primer pabellón: obligatoriamente 2 técnicos
        cupos[self.pabellones[0].Identificador] = 2
        tecnicos_restantes = total_tecnicos - 2
        
        # Distribuir el resto equitativamente
        if num_pabellones > 1:
            for pab in self.pabellones[1:]:
                cupo = tecnicos_restantes // (num_pabellones - 1)
                cupos[pab.Identificador] = cupo
                tecnicos_restantes -= cupo
            
            # Agregar técnicos sobrantes al último pabellón
            if tecnicos_restantes > 0:
                cupos[self.pabellones[-1].Identificador] += tecnicos_restantes
        
        return cupos
    
    def obtener_tecnicos_disponibles(self, dia):
        """
        Retorna técnicos disponibles (habilitados y no ausentes ese día)
        """
        disponibles = [t for t in self.tecnicos if t.Habilitado]
        return disponibles
    
    def esta_bloqueado(self, dia, pabellon, tecnico):
        """
        Verifica si hay un bloqueo manual para esta asignación
        """
        if dia in self.locks:
            if pabellon in self.locks[dia]:
                return tecnico in self.locks[dia][pabellon]
        return False
    
    def puede_asignarse(self, tecnico, dia, pabellon, asignacion_actual):
        """
        Valida si un técnico puede asignarse a un pabellón en un día específico
        """
        # No puede estar bloqueado
        if self.esta_bloqueado(dia, pabellon, tecnico.Rut):
            return False
        
        # No puede estar ya asignado ese día
        if pabellon in asignacion_actual[dia]:
            if tecnico.Rut in asignacion_actual[dia][pabellon]:
                return False
        
        return True
    
    def obtener_tecnico_menos_asignado(self, disponibles, asignacion_actual, dia):
        """
        Retorna el técnico menos asignado (Round-Robin).
        Prioriza por UltimaAsignacion (más antigua = más prioritario)
        """
        # Filtrar técnicos que no tengan bloqueo en pabellones ya asignados
        candidatos = []
        
        for tecnico in disponibles:
            # Contar cuántas veces ha sido asignado hasta ahora
            asignaciones = sum(
                len(tecs) for pab_asigs in asignacion_actual.values()
                for tecs in pab_asigs.values()
            )
            
            # Agregar a candidatos
            candidatos.append((tecnico.UltimaAsignacion, tecnico))
        
        # Ordenar por UltimaAsignacion (más antigua primero)
        candidatos.sort(key=lambda x: x[0])
        
        return candidatos[0][1] if candidatos else None
    
    def backtracking(self, dia_idx, asignacion_actual):
        """
        Algoritmo de Backtracking para asignar técnicos a pabellones.
        
        Args:
            dia_idx: Índice del día actual
            asignacion_actual: Dict con asignaciones del día actual
        
        Returns:
            True si se encontró una solución, False si no
        """
        # Caso base: se procesaron todos los días
        if dia_idx >= len(self.dias):
            self.solucion = asignacion_actual
            return True
        
        dia = self.dias[dia_idx]
        
        # Inicializar asignación del día
        if dia not in asignacion_actual:
            asignacion_actual[dia] = {}
        
        # Obtener técnicos disponibles y cupos
        disponibles = self.obtener_tecnicos_disponibles(dia)
        cupos = self.obtener_cupos_por_pabellon()
        
        # Procesar cada pabellón
        for pabellon in self.pabellones:
            pab_id = pabellon.Identificador
            cupo = cupos.get(pab_id, 0)
            
            asignacion_actual[dia][pab_id] = []
            
            # Asignar técnicos al pabellón según su cupo
            for _ in range(cupo):
                tecnico_asignado = False
                
                for tecnico in disponibles:
                    if (self.puede_asignarse(tecnico, dia, pab_id, asignacion_actual) and
                        tecnico.Rut not in asignacion_actual[dia][pab_id]):
                        
                        # Asignar técnico
                        asignacion_actual[dia][pab_id].append(tecnico.Rut)
                        self.asignaciones_por_tecnico[tecnico.Rut].append((dia, pab_id))
                        
                        tecnico_asignado = True
                        break
                
                # Si no se pudo asignar y es el primer pabellón (cupo obligatorio)
                if not tecnico_asignado and pab_id == self.pabellones[0].Identificador:
                    # Backtrack
                    asignacion_actual[dia][pab_id] = []
                    return False
        
        # Pasar al siguiente día
        if self.backtracking(dia_idx + 1, asignacion_actual):
            return True
        
        # Backtrack
        if dia in asignacion_actual:
            del asignacion_actual[dia]
        
        return False
    
    def resolver(self):
        """
        Ejecuta el algoritmo de backtracking.
        
        Returns:
            Dict con la solución o None si no hay solución
        """
        asignacion_inicial = {}
        
        if self.backtracking(0, asignacion_inicial):
            return self.solucion
        else:
            return None
    
    def guardar_en_db(self, solucion, estado="Éxito"):
        """
        Guarda las asignaciones en la base de datos (tabla Historico)
        
        Args:
            solucion: Dict con la solución {dia: {pabellon: [tecnicos]}}
            estado: Estado de la asignación (Éxito, Fallo, Manual, etc.)
        """
        if not solucion:
            return False
        
        try:
            for dia, asignacion_dia in solucion.items():
                for pab_id, tecnicos_ruts in asignacion_dia.items():
                    for rut_tecnico in tecnicos_ruts:
                        # Crear registro en Historico
                        registro = Historico(
                            RutTecnico=rut_tecnico,
                            IdPabellon=pab_id,
                            DiaSemana=dia,
                            FechaAsignacion=datetime.utcnow(),
                            Estado=estado
                        )
                        db.session.add(registro)
                        
                        # Actualizar UltimaAsignacion del técnico
                        tecnico = Tecnico.query.filter_by(Rut=rut_tecnico).first()
                        if tecnico:
                            tecnico.UltimaAsignacion = datetime.utcnow()
            
            db.session.commit()
            return True
        
        except Exception as e:
            db.session.rollback()
            print(f"Error al guardar en BD: {e}")
            return False


def generar_horario(tecnicos, pabellones, dias, locks=None):
    """
    Función principal para generar el horario.
    
    Args:
        tecnicos: Lista de objetos Tecnico
        pabellones: Lista de objetos Pabellon
        dias: Lista de días
        locks: Dict con bloqueos manuales
    
    Returns:
        Tupla (solucion, exito) donde exito es True si se encontró solución
    """
    solver = SolverAsignacion(tecnicos, pabellones, dias, locks)
    solucion = solver.resolver()
    
    if solucion:
        # Guardar en BD
        solver.guardar_en_db(solucion, "Éxito")
        return solucion, True
    else:
        return None, False