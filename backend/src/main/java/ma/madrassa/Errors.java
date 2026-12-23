package ma.madrassa;

import java.util.Map;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.converter.HttpMessageNotReadableException;

@RestControllerAdvice
public class Errors {
    @ExceptionHandler(ApiError.class)
    ResponseEntity<?> business(ApiError e) { return ResponseEntity.status(e.status).body(Map.of("message",e.getMessage())); }
    @ExceptionHandler({MethodArgumentNotValidException.class,HttpMessageNotReadableException.class})
    ResponseEntity<?> invalid(Exception e) { return ResponseEntity.badRequest().body(Map.of("message","Formulaire invalide : vérifiez les champs, les quantités et le format des dates.")); }
    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<?> conflict(Exception e) { return ResponseEntity.status(409).body(Map.of("message","Cette opération est incompatible avec les données existantes (doublon ou référence invalide).")); }
    @ExceptionHandler(PessimisticLockingFailureException.class)
    ResponseEntity<?> concurrent(Exception e) { return ResponseEntity.status(409).body(Map.of("message","Une autre opération est en cours sur ces données. Actualisez puis réessayez.")); }
}
